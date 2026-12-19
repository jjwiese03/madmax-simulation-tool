if !@isdefined(transfer_matrix)
    include("transfer_matrix.jl")
end

abstract type Version end
abstract type PlaneWave <: Version end
abstract type WithAxion <: Version end

"""
    calculate_field(::Type{PlaneWave}, freqs::AbstractVector{<:Real}, distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3, nm::Real=1e15, dpi::Int=500)

Calculate the E-Field of an externally stimulated 1D MADMAX setup.
"""
function calculate_field(::Type{PlaneWave}, freqs::AbstractVector{<:Real}, distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0,
        thickness::Union{Real,AbstractVector{<:Real}}=1e-3,
        nm::Real=1e15, dpi::Int=500)

    if isempty(distances)
        return Float64[], zeros(ComplexF64, 0, length(freqs))
    end
    if thickness isa AbstractVector && length(thickness) != length(distances)
        throw(DimensionMismatch("thickness length ($(length(thickness))) must match distances length ($(length(distances)))"))
    end

    safe_dpi = max(2, dpi)
    RB_all = transfer_matrix(Dist, freqs, distances; eps=eps, tand=tand, thickness=thickness, nm=nm)

    ϵ  = Float64(eps) * (1.0 - 1.0im * Float64(tand))
    nd = sqrt(ϵ)

    G_d2v = Mat2((1 + nd) / 2, (1 - nd) / 2, (1 - nd) / 2, (1 + nd) / 2)
    G_v2d = Mat2((nd + 1) / (2 * nd), (nd - 1) / (2 * nd), (nd - 1) / (2 * nd), (nd + 1) / (2 * nd))

    total_points = 2 * length(distances) * safe_dpi
    z_vals = zeros(Float64, total_points)
    E_vals = zeros(ComplexF64, total_points, length(freqs))

    total_thickness = thickness isa AbstractVector ? sum(Float64, thickness) : Float64(thickness) * length(distances)
    current_z_init = sum(Float64, distances) + total_thickness

    @inbounds for (j_col, j) in enumerate(eachindex(freqs))
        freq = Float64(freqs[j])
        r = RB_all[j_col, 1]
        V = Vec2(r, 1.0 + 0.0im)

        current_z = current_z_init
        idx = 1

        for i in Iterators.reverse(eachindex(distances))
            th = _disc_thickness(thickness, i)
            V = G_v2d * V

            z_next = current_z - th
            z_grid = range(z_next, current_z, length=safe_dpi)

            for z in reverse(z_grid)
                j_col == 1 && (z_vals[idx] = z)
                dz = current_z - z
                phase = 2 * freq * nd * dz / c0
                E_vals[idx, j_col] = V.v1 * cispi(phase) + V.v2 * cispi(-phase)
                idx += 1
            end

            pd_right_disc = cispi(2 * freq * nd * th / c0)
            pd_left_disc  = cispi(-2 * freq * nd * th / c0)
            V = Vec2(V.v1 * pd_right_disc, V.v2 * pd_left_disc)
            current_z = z_next

            V = G_d2v * V

            d = Float64(distances[i])
            z_next = current_z - d
            z_grid = range(z_next, current_z, length=safe_dpi)

            for z in reverse(z_grid)
                j_col == 1 && (z_vals[idx] = z)
                dz = current_z - z
                phase = 2 * freq * dz / c0
                E_vals[idx, j_col] = V.v1 * cispi(phase) + V.v2 * cispi(-phase)
                idx += 1
            end

            pd_right = cispi(2 * freq * d / c0)
            pd_left  = cispi(-2 * freq * d / c0)
            V = Vec2(V.v1 * pd_right, V.v2 * pd_left)
            current_z = z_next
        end
    end

    reverse!(z_vals)
    E_vals = E_vals[end:-1:1, :]

    return z_vals, E_vals
end

"""
    calculate_field(::Type{WithAxion}, freqs::AbstractVector{<:Real}, distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0, thickness::Union{Real,AbstractVector{<:Real}}=1e-3, nm::Real=1e15, dpi::Int=500)

Calculate the E-Field of an internally stimulated 1D MADMAX through axion-to-photon conversion.
"""
function calculate_field(::Type{WithAxion}, freqs::AbstractVector{<:Real}, distances::AbstractVector{<:Real};
        eps::Real=24.0, tand::Real=0.0,
        thickness::Union{Real,AbstractVector{<:Real}}=1e-3,
        nm::Real=1e15, dpi::Int=500)

    if isempty(distances)
        return Float64[], zeros(ComplexF64, 0, length(freqs))
    end
    if thickness isa AbstractVector && length(thickness) != length(distances)
        throw(DimensionMismatch("thickness length ($(length(thickness))) must match distances length ($(length(distances)))"))
    end

    safe_dpi = max(2, dpi)
    RB_all = transfer_matrix(Dist, freqs, distances; eps=eps, tand=tand, thickness=thickness, nm=nm)

    ϵ  = Float64(eps) * (1.0 - 1.0im * Float64(tand))
    nd = sqrt(ϵ)

    A = 1.0 / ϵ - 1.0
    S_axion = Vec2(A / 2, A / 2)

    G_d2v = Mat2((1 + nd) / 2, (1 - nd) / 2, (1 - nd) / 2, (1 + nd) / 2)
    G_v2d = Mat2((nd + 1) / (2 * nd), (nd - 1) / (2 * nd), (nd - 1) / (2 * nd), (nd + 1) / (2 * nd))

    total_points = 2 * length(distances) * safe_dpi
    z_vals = zeros(Float64, total_points)
    E_vals = zeros(ComplexF64, total_points, length(freqs))

    total_thickness = thickness isa AbstractVector ? sum(Float64, thickness) : Float64(thickness) * length(distances)
    current_z_init = sum(Float64, distances) + total_thickness

    @inbounds for (j_col, j) in enumerate(eachindex(freqs))
        freq = Float64(freqs[j])
        β = RB_all[j_col, 2]
        V = Vec2(β, 0.0 + 0.0im)

        current_z = current_z_init
        idx = 1

        for i in Iterators.reverse(eachindex(distances))
            th = _disc_thickness(thickness, i)
            V = G_v2d * V + S_axion

            z_next = current_z - th
            z_grid = range(z_next, current_z, length=safe_dpi)
            E_a = 1.0 / ϵ

            for z in reverse(z_grid)
                j_col == 1 && (z_vals[idx] = z)
                dz = current_z - z
                phase = 2 * freq * nd * dz / c0
                E_prop = V.v1 * cispi(phase) + V.v2 * cispi(-phase)
                E_vals[idx, j_col] = -E_prop + E_a
                idx += 1
            end

            pd_right_disc = cispi(2 * freq * nd * th / c0)
            pd_left_disc  = cispi(-2 * freq * nd * th / c0)
            V = Vec2(V.v1 * pd_right_disc, V.v2 * pd_left_disc)
            current_z = z_next

            V = G_d2v * V - S_axion

            d = Float64(distances[i])
            z_next = current_z - d
            z_grid = range(z_next, current_z, length=safe_dpi)
            E_a_vac = 1.0

            for z in reverse(z_grid)
                j_col == 1 && (z_vals[idx] = z)
                dz = current_z - z
                phase = 2 * freq * dz / c0
                E_prop = V.v1 * cispi(phase) + V.v2 * cispi(-phase)
                E_vals[idx, j_col] = -E_prop + E_a_vac
                idx += 1
            end

            pd_right = cispi(2 * freq * d / c0)
            pd_left  = cispi(-2 * freq * d / c0)
            V = Vec2(V.v1 * pd_right, V.v2 * pd_left)
            current_z = z_next
        end
    end

    reverse!(z_vals)
    E_vals = E_vals[end:-1:1, :]

    return z_vals, E_vals
end

"""
    calculate_field(T::Type{<:Version}, freq::Real, distances::AbstractVector; kwargs...)

Wrapper function for evaluating a single frequency.
"""
function calculate_field(T::Type{<:Version}, freq::Real, distances::AbstractVector; kwargs...)
    z_vals, E_vals = calculate_field(T, [freq], distances; kwargs...)
    return z_vals, isempty(E_vals) ? ComplexF64[] : E_vals[:, 1]
end

# Optional standalone demo plotting when executed directly as a script
# (avoids loading Plots.jl when included by the headless Genie web server).
if abspath(PROGRAM_FILE) == @__FILE__
    using Plots

    function plot_field(z_vals::AbstractVector{<:Real}, E_vals::AbstractVector{<:Complex}, distances::AbstractVector{<:Real};
            mirror::Real=-2e-3, thickness::Real=1e-3, title::String="")

        p = plot(xlabel="z/m", ylabel="E/E0", title=title, legend=:best)
        vspan!(p, [mirror, 0.0], color=:blue, alpha=0.5, label="Spiegel", linecolor=:transparent)

        current_z_plot = 0.0
        for i in eachindex(distances)
            current_z_plot += distances[i]
            disk_start = current_z_plot
            disk_end = current_z_plot + thickness

            lbl = i == 1 ? "Disk" : ""
            vspan!(p, [disk_start, disk_end], color=:gray, alpha=0.3, label=lbl, linecolor=:transparent)
            current_z_plot += thickness
        end

        plot!(p, z_vals, real(E_vals), label="Re(E)", color=:blue)
        plot!(p, z_vals, imag(E_vals), label="Im(E)", color=:red)
        display(p)
        return p
    end

    default_distance = [
        1.00334, 6.94754, 7.1766, 7.22788, 7.19717, 7.23776, 7.07746, 7.57173,
        7.08019, 7.24657, 7.21708, 7.18317, 7.13025, 7.2198,  7.45585, 7.39873,
        7.15403, 7.14252, 6.83105, 7.42282
    ] * 1e-3

    freq_range = 22e9:1e6:22.02e9
    z_vals, E_matrix_plane = calculate_field(PlaneWave, freq_range, default_distance)
    target_idx = 6
    freq2plot = freq_range[target_idx]
    E_target_plane = E_matrix_plane[:, target_idx]
    E_plane_plot = E_target_plane .* exp(-1im * angle(E_target_plane[end]))
    plot_field(z_vals, E_plane_plot, default_distance; title="Plane Wave @ $(freq2plot / 1e9) GHz")

    z_vals, E_matrix = calculate_field(WithAxion, freq_range, default_distance)
    E_target_axion = E_matrix[:, target_idx]
    E_axion_plot = E_target_axion .* exp(-1im * pi / 2 * 0.95)
    plot_field(z_vals, E_axion_plot, default_distance; title="Axion Signal @ $(freq2plot / 1e9) GHz")
end
