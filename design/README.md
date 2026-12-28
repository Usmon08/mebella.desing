# Usta robot 3D assets
The five transparent animated WebP files are rendered from original Blender procedural geometry. Run from project root with Blender 4.3 or compatible and Python+Pillow:
- blender -b -t 8 --python design/usta_robot_animations.py
- python design/encode_usta_animations.py
The introductory single rendering is produced by design/usta_robot_render.py.
The reduced-motion still assets are kept alongside each animation. The editor uses pre-rendered WebP rather than another WebGL scene.
