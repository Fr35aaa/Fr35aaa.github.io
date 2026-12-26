# Deadlyrose

A local WebGL2 volumetric GPU workload, inspired by cznull's public volume-shader demo. This implementation is independently written: the cznull checkout does not include a reuse license, so its source is not copied.

The 128 × 192 × 128 two-channel volume comes from the actual MIT-licensed FormFlux `Rose().pose(11.0)` surfaces: 42 golden-angle petals, bent stem, three leaves and five sepals. It is not a Mandelbulb with a rose texture, a video, or the original glyph renderer. Thin-shell voxelization approximates those surfaces; volumetric lighting changes their appearance. FormFlux attribution is in [LICENSE](LICENSE).

The fragment shader integrates density front-to-back through a sampled distance field, computing six-tap surface normals and secondary shadow rays. Workload settings increase primary ray limits, shadow samples and backing-buffer resolution. Preview uses 160/12 steps, Heavy 320/24, Extreme 512/48. Pixel budgets are capped at 0.8M/2M/4M respectively, with DPR capped at 2. No artificial busy loops, synchronous GPU waits or network stress are used.

Start is explicit. Changing quality stops a running test and requires another Start. Stop, Escape, leaving the tab, WebGL context loss and the 60-second limit stop scheduling frames. GPU commands already submitted cannot be instantly cancelled. A device may still stutter or heat up; start with Preview. There is no thermal sensor access or guarantee against driver resets.

FPS is requestAnimationFrame throughput and can be capped by the display. GPU milliseconds use EXT_disjoint_timer_query_webgl2 when available, excluding disjoint samples. Neither measurement is a standardized hardware score. Compare identical settings, resolution and browser. All processing stays local, with no analytics.

Regenerate the volume using `python scripts/build-rose-volume.py /path/to/formflux` from the site root, with NumPy, SciPy and FormFlux's import dependencies installed. The original FormFlux checkout is not modified.