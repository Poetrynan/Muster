// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // `Muster --mcp`: serve Muster's synced data to an MCP client over stdio without
    // starting the UI. Handled before Tauri so the single-instance guard does not
    // redirect it to the running app.
    if std::env::args().any(|a| a == muster_lib::agent_bridge::MCP_ARG) {
        std::process::exit(muster_lib::mcp::run_stdio());
    }
    muster_lib::run()
}
