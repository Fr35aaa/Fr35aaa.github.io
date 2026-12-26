"""Re-render only the original FormFlux rose for the /roseyy static page.

Install FormFlux's requirements in a virtual environment first, then run this
script with the path to a FormFlux checkout as the only argument. Its episode,
geometry, lighting, timeline, font, and export settings are left unchanged.
On headless Linux, EGL replaces only the OpenGL context creation backend.
"""
import os
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit('Provide the path to the FormFlux checkout.')
source = Path(sys.argv[1]).resolve()
if not (source / 'episodes' / 'rose.py').is_file():
    raise SystemExit('The checkout does not contain episodes/rose.py.')
sys.path.insert(0, str(source))

if sys.platform.startswith('linux'):
    os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE', '1')
    os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
    import moderngl
    context = moderngl.create_standalone_context
    def headless_context(**kwargs):
        return context(backend='egl', **kwargs)
    moderngl.create_standalone_context = headless_context

from PIL import Image
from episodes.rose import Rose
from engine.renderer import Studio, WIDTH, HEIGHT
from engine.export import Mp4

out = Path(__file__).resolve().parents[1] / 'roseyy'
out.mkdir(parents=True, exist_ok=True)
studio = Studio(Rose())
Image.frombytes('RGB', (WIDTH, HEIGHT), studio.render_frame(round(9.5 * 30))).save(out / 'poster.jpg', quality=95)
video = Mp4(out / 'rose.mp4', WIDTH, HEIGHT, 30)
for frame in range(studio.timeline.frames):
    video.write(studio.render_frame(frame))
    if frame % 45 == 44:
        print(f'{frame + 1}/{studio.timeline.frames}', flush=True)
video.close()
