using Genie

# Default to "prod" for safe error handling; override via GENIE_ENV=dev locally
ENV["GENIE_ENV"] = get(ENV, "GENIE_ENV", "prod")

# Keep server blocking when launched non-interactively (e.g., systemd / CLI)
Genie.config.run_as_server = !isinteractive() || (get(ENV, "GENIE_RUN_AS_SERVER", "false") == "true")
Genie.config.server_host = get(ENV, "HOST", "127.0.0.1")
Genie.config.server_port = parse(Int, get(ENV, "PORT", "8000"))
Genie.config.websockets_server = true
Genie.config.server_document_root = normpath(joinpath(@__DIR__, "..", "frontend"))
Genie.config.server_handle_static_files = true

Genie.loadapp()
Genie.up()
