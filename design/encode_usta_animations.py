from PIL import Image, ImageChops
from pathlib import Path
root=Path('/tmp/usta-r4-frames')
assets=Path('assets')
for mood in ['help','design','cabinet','measure','ready']:
 paths=sorted((root/mood).glob('*.png'))
 assert len(paths)==16,(mood,len(paths))
 frames=[Image.open(f).convert('RGBA') for f in paths]
 boxes=[im.getbbox() for im in frames]
 x0=min(b[0] for b in boxes);y0=min(b[1] for b in boxes);x1=max(b[2] for b in boxes);y1=max(b[3] for b in boxes)
 # a steady square framing for the complete movement, not per-frame cropping
 side=max(x1-x0,y1-y0)+12;cx=(x0+x1)//2;cy=(y0+y1)//2
 crop=(cx-side//2,cy-side//2,cx+(side-side//2),cy+(side-side//2))
 frames=[im.crop(crop).resize((320,320),Image.Resampling.LANCZOS) for im in frames]
 durations=[100]*len(frames)
 if mood=='design':durations[-1]=550
 if mood=='ready':durations[-1]=180
 target=assets/f'usta-{mood}.webp'
 frames[0].save(target,save_all=True,append_images=frames[1:],duration=durations,loop=0,quality=76,method=4,minimize_size=True)
 frames[0 if mood!='design' else -1].save(assets/f'usta-{mood}-still.webp',quality=85,method=6)
 check=Image.open(target)
 assert check.n_frames>=12,(mood,check.n_frames)
 check.seek(0);start=check.convert('RGB');check.seek(4);assert ImageChops.difference(start,check.convert('RGB')).getbbox(),mood
 print(mood,check.n_frames,target.stat().st_size, 'bytes')
