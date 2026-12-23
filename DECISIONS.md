# Decisions
- Lock-step: draw the camera frame together with the landmarks measured on it, so lag cannot detach the pane; predict only when tracking is late. (lead)
- WebGL2, not WebGPU: MediaPipe already lives in WebGL, every technique needed fits fragment and vertex shaders, and it runs headless here. (lead)
- The pane's shape is always the true finger tips; the picture is mapped on a slightly larger sheet when a side is nearly shut, so it gets cut off, not crushed. (lead)
- No worktrees for agents: each owns named files in the one checkout. (orchestrator's note: worktree tool hangs)
