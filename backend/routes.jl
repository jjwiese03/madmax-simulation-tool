module Routes

import Genie: Genie, Router, Requests, WebChannels, Assets, Renderer
import JSON

include("transfer_matrix.jl")
include("PlotEFieldOneDim.jl")

const INDEX_PATH = normpath(joinpath(@__DIR__, "..", "frontend", "index.html"))
const CACHED_INDEX_HTML = Ref{String}("")

# Resource limits to prevent DoS / OOM on constrained hosts (e.g., Raspberry Pi)
const MAX_DISCS = 100
const MAX_FREQS = 2_000
const MAX_DPI   = 500

function _render_index_html()::String
    if get(ENV, "GENIE_ENV", "prod") == "dev" || isempty(CACHED_INDEX_HTML[])
        raw_html = read(INDEX_PATH, String)
        CACHED_INDEX_HTML[] = replace(raw_html, "</body>" => Assets.channels_support("compute") * "</body>")
    end
    return CACHED_INDEX_HTML[]
end

function _parse_real_vec(val, name::String, max_len::Int; min_val::Float64=-Inf, max_val::Float64=Inf)::Vector{Float64}
    if !(val isa AbstractVector)
        throw(ArgumentError("'$name' must be an array of numbers"))
    end
    if length(val) > max_len
        throw(ArgumentError("'$name' exceeds maximum length of $max_len"))
    end
    out = Vector{Float64}(undef, length(val))
    for (i, x) in enumerate(val)
        if !(x isa Real)
            throw(ArgumentError("'$name[$i]' must be a real number"))
        end
        fx = Float64(x)
        if !isfinite(fx) || fx < min_val || fx > max_val
            throw(ArgumentError("'$name[$i]' is out of allowed bounds"))
        end
        out[i] = fx
    end
    return out
end

function _parse_scalar(val, default::Float64, name::String; min_val::Float64=-Inf, max_val::Float64=Inf)::Float64
    val === nothing && return default
    if !(val isa Real)
        throw(ArgumentError("'$name' must be a number"))
    end
    f = Float64(val)
    if !isfinite(f) || f < min_val || f > max_val
        throw(ArgumentError("'$name' is out of allowed bounds"))
    end
    return f
end

function _run_validated_simulation(data::AbstractDict)
    freqs     = _parse_real_vec(get(data, "freqs", nothing), "freqs", MAX_FREQS; min_val=1.0, max_val=1e14)
    distances = _parse_real_vec(get(data, "distances", Any[]), "distances", MAX_DISCS; min_val=0.0, max_val=10.0)
    isempty(freqs) && throw(ArgumentError("'freqs' must not be empty"))

    eps  = _parse_scalar(get(data, "eps", nothing), 24.0, "eps"; min_val=1.0, max_val=1e4)
    tand = _parse_scalar(get(data, "tand", nothing), 0.0, "tand"; min_val=0.0, max_val=1.0)
    nm   = _parse_scalar(get(data, "nm", nothing), 1e15, "nm"; min_val=1.0, max_val=1e20)

    raw_th = get(data, "thickness", 1e-3)
    thickness = if raw_th isa AbstractVector
        th_vec = _parse_real_vec(raw_th, "thickness", MAX_DISCS; min_val=1e-7, max_val=1.0)
        length(th_vec) == length(distances) || throw(ArgumentError("'thickness' length must match 'distances'"))
        th_vec
    else
        _parse_scalar(raw_th, 1e-3, "thickness"; min_val=1e-7, max_val=1.0)
    end

    rb = transfer_matrix(Dist, freqs, distances; eps=eps, tand=tand, thickness=thickness, nm=nm)
    return Dict(
        "status"       => "ok",
        "reflectivity" => abs2.(rb[:, 1]),
        "boostfactor"  => abs2.(rb[:, 2])
    )
end

Router.route("/") do
    Genie.WebChannels.unsubscribe_disconnected_clients()
    Renderer.Html.html(_render_index_html())
end

Router.route("/api/simulate", method = Router.POST) do
    try
        payload = Requests.jsonpayload()
        payload isa AbstractDict || return Renderer.Json.json(Dict("status" => "error", "message" => "Expected JSON object"), status = 400)
        res = _run_validated_simulation(payload)
        return Renderer.Json.json(res)
    catch err
        msg = err isa ArgumentError ? err.msg : "Invalid simulation request"
        return Renderer.Json.json(Dict("status" => "error", "message" => msg), status = 400)
    end
end

Router.channel("/compute/simulate") do
    socket  = Router.params(:WS_CLIENT)
    payload = Router.params(:payload)
    try
        data = payload isa AbstractDict ? payload : JSON.parse(String(payload))
        res = _run_validated_simulation(data)
        WebChannels.message(socket, JSON.json(res))
    catch err
        msg = err isa ArgumentError ? err.msg : "Invalid simulation payload"
        WebChannels.message(socket, JSON.json(Dict("status" => "error", "message" => msg)))
    end
end

Router.channel("/compute/echo") do
    socket = Router.params(:WS_CLIENT)
    WebChannels.message(socket, JSON.json(Dict("status" => "ok", "message" => "pong")))
end

end
