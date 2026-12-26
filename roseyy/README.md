# Roseyy

The page plays only the original FORM//FLUX rose episode, rendered from the local FormFlux checkout. No other episodes, application navigation, or external runtime dependencies are included.

The video preserves the original rose geometry, character animation, camera, lighting, 15-second timeline, 1080×1920 resolution, 30 FPS, and H.264 export settings. It is displayed without cropping and loops silently. The browser falls back to a Play button if autoplay is blocked.

To regenerate, install the requirements from a FormFlux checkout into a Python virtual environment and run [../scripts/render-rose.py](../scripts/render-rose.py) with the checkout's absolute path. Headless Linux rendering uses EGL; the original episode and engine are not modified.

FORM//FLUX is by Sxnjiq, licensed under MIT; see [LICENSE](LICENSE). The original rendering uses DejaVu Sans Mono; its attribution is retained in [FONT-LICENSE.txt](FONT-LICENSE.txt).
