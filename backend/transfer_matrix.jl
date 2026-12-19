const c0 = 299792458.0

abstract type Space end
abstract type Dist <: Space end
abstract type Pos  <: Space end

# Stack-allocated 2x2 complex matrix (column-major: m11, m21, m12, m22) and 2-vector
# Avoids heap allocations and removes the external StaticArrays dependency.
struct Mat2
    m11::ComplexF64
    m21::ComplexF64
    m12::ComplexF64
    m22::ComplexF64
end

struct Vec2
    v1::ComplexF64
    v2::ComplexF64
end

@inline Base.:+(A::Mat2, B::Mat2) = Mat2(A.m11 + B.m11, A.m21 + B.m21, A.m12 + B.m12, A.m22 + B.m22)
@inline Base.:-(A::Mat2, B::Mat2) = Mat2(A.m11 - B.m11, A.m21 - B.m21, A.m12 - B.m12, A.m22 - B.m22)
@inline Base.:*(A::Mat2, B::Mat2) = Mat2(
    A.m11 * B.m11 + A.m12 * B.m21,
    A.m21 * B.m11 + A.m22 * B.m21,
    A.m11 * B.m12 + A.m12 * B.m22,
    A.m21 * B.m12 + A.m22 * B.m22
)
@inline Base.:*(A::Mat2, v::Vec2) = Vec2(
    A.m11 * v.v1 + A.m12 * v.v2,
    A.m21 * v.v1 + A.m22 * v.v2
)
@inline Base.:+(a::Vec2, b::Vec2) = Vec2(a.v1 + b.v1, a.v2 + b.v2)
@inline Base.:-(a::Vec2, b::Vec2) = Vec2(a.v1 - b.v1, a.v2 - b.v2)
@inline scale_cols(A::Mat2, c1::ComplexF64, c2::ComplexF64) = Mat2(A.m11 * c1, A.m21 * c1, A.m12 * c2, A.m22 * c2)

@inline _disc_thickness(thickness::Real, ::Int) = Float64(thickness)
@inline _disc_thickness(thickness::AbstractVector{<:Real}, i::Int) = Float64(thickness[i])

function pos2dist(position::AbstractVector{<:Real}, thickness::Union{Real,AbstractVector{<:Real}}=1e-3)
    n = length(position)
    if thickness isa AbstractVector && length(thickness) != n
        throw(DimensionMismatch("thickness length ($(length(thickness))) must match position length ($n)"))
    end
    dists = Vector{Float64}(undef, n)
    first_idx = firstindex(position)
    @inbounds for (k, i) in enumerate(eachindex(position))
        prev_edge = i == first_idx ? 0.0 : Float64(position[i - 1]) + _disc_thickness(thickness, i - 1)
        dists[k] = Float64(position[i]) - prev_edge
    end
    return dists
end


function transfer_matrix(::Type{Dist}, freqs::Union{Real,AbstractVector{<:Real}},
        distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0,
        thickness::Union{Real,AbstractVector{<:Real}}=1e-3,
        nm::Real=1e15)::Matrix{ComplexF64}

    if thickness isa AbstractVector && length(thickness) != length(distances)
        throw(DimensionMismatch("thickness length ($(length(thickness))) must match distances length ($(length(distances)))"))
    end

    ϵ   = Float64(eps) * (1.0 - 1.0im * Float64(tand))
    nd  = sqrt(ϵ)
    nmc = complex(Float64(nm))
    ϵm  = nmc^2
    A   = 1.0 - 1.0 / ϵ
    A0  = 1.0 - 1.0 / ϵm

    freq_vec = freqs isa Real ? (Float64(freqs),) : freqs
    l = length(freq_vec)
    RB = Matrix{ComplexF64}(undef, l, 2)

    Gd = Mat2((1 + nd) / 2, (1 - nd) / 2, (1 - nd) / 2, (1 + nd) / 2)
    Gv = Mat2((nd + 1) / (2 * nd), (nd - 1) / (2 * nd), (nd - 1) / (2 * nd), (nd + 1) / (2 * nd))
    G0 = Mat2((1 + nmc) / 2, (1 - nmc) / 2, (1 - nmc) / 2, (1 + nmc) / 2)

    S  = Mat2(A / 2, 0.0im, 0.0im, A / 2)
    S0 = Mat2(A0 / 2, 0.0im, 0.0im, A0 / 2)

    has_discs = !isempty(distances)
    first_i = has_discs ? firstindex(distances) : 1

    @inbounds for (j_out, j) in enumerate(eachindex(freq_vec))
        f = Float64(freq_vec[j])
        T = has_discs ? Gd : G0
        M = has_discs ? S  : S0

        if has_discs
            # iterate in reverse order to sum up M in single sweep (thx david)
            for i in Iterators.reverse(eachindex(distances))
                th = _disc_thickness(thickness, i)
                pd1 = cispi(-2 * f * nd * th / c0)
                pd2 = cispi(+2 * f * nd * th / c0)

                T = scale_cols(T, pd1, pd2)
                M = M - T * S
                T = T * Gv

                d = Float64(distances[i])
                pp1 = cispi(ComplexF64(-2 * f * d / c0))
                pp2 = conj(pp1)
                T = scale_cols(T, pp1, pp2)

                if i > first_i
                    M = M + T * S
                    T = T * Gd
                else
                    M = M + T * S0
                    T = T * G0
                end
            end
        end

        r = T.m12 / T.m22
        RB[j_out, 1] = r
        RB[j_out, 2] = (M.m11 + M.m12) - (M.m21 + M.m22) * r
    end

    return RB
end

transfer_matrix(freqs::Union{Real,AbstractVector{<:Real}}, distances::AbstractVector{<:Real};
    eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3, nm::Real=1e15) =
    transfer_matrix(Dist, freqs, distances; tand=tand, eps=eps, thickness=thickness, nm=nm)


function transfer_matrix(::Type{Pos}, freqs::Union{Real,AbstractVector{<:Real}},
        position::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0,
        thickness::Union{Real,AbstractVector{<:Real}}=1e-3,
        nm::Real=1e15)::Matrix{ComplexF64}
    return transfer_matrix(Dist, freqs, pos2dist(position, thickness);
        eps=eps, tand=tand, thickness=thickness, nm=nm)
end


@doc """
transfer_matrix(::Type{Space}, freqs::Union{Real,AbstractVector{<:Real}},
    disc_configuration::AbstractVector{<:Real};
    eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3, nm::Real=1e15)::Matrix{ComplexF64}

Return matrix containing (complex) reflectivity (first column) and boost (second column) of the
[transfer matrix algorithm](https://arxiv.org/pdf/1612.07057) for a disc system.

Use `Dist, Pos <: Space` to denote whether `disc_configuration` is given in distance space or position space.
Omitting `Space` defaults to distance space.

# Examples
```jldoctest
julia> tm = transfer_matrix(Dist, 22e9:0.01e9:22.05e9, [1,2,3,4]*1e-3)
6×2 Matrix{ComplexF64}:
 -0.920801+0.390032im  0.572322-0.116214im
 -0.920395+0.39099im    0.57135-0.116326im
 -0.919987+0.39195im   0.570373-0.116437im
 -0.919576+0.392912im  0.569392-0.116547im
 -0.919163+0.393876im  0.568408-0.116656im
 -0.918749+0.394843im  0.567419-0.116764im

julia> ref = tm[:,1]; boost = abs2.(tm[:,2]);
```
""" transfer_matrix


function transfer_matrix_2port(::Type{Dist}, freqs::Union{Real,AbstractVector{<:Real}},
        distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3)

    th_fwd = thickness isa AbstractVector ? vcat(eltype(thickness)(1e-3), thickness) : thickness
    th_rev = thickness isa AbstractVector ? vcat(eltype(thickness)(1e-3), reverse(thickness)) : thickness

    RB2 = transfer_matrix(Dist, freqs, vcat(0, distances);
        eps=eps, tand=tand, thickness=th_fwd, nm=1)
    RB1 = transfer_matrix(Dist, freqs, vcat(0, reverse(distances));
        eps=eps, tand=tand, thickness=th_rev, nm=1)

    return [RB2, RB1]
end

transfer_matrix_2port(::Type{Pos}, freqs::Union{Real,AbstractVector{<:Real}},
        positions::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3) =
    transfer_matrix_2port(Dist, freqs, pos2dist(positions, thickness);
        eps=eps, tand=tand, thickness=thickness)

transfer_matrix_2port(freqs::Union{Real,AbstractVector{<:Real}},
        distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3) =
    transfer_matrix_2port(Dist, freqs, distances; eps=eps, tand=tand, thickness=thickness)
