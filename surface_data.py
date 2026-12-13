"""Generate seamless material data. RGB = elevation, roughness, albedo/AO factor."""
import numpy as np
from PIL import Image
from pathlib import Path
rng=np.random.default_rng(24)
def write(name,h,r,c):
 arr=np.stack(np.broadcast_arrays(h,r,c),axis=2)
 Image.fromarray(np.clip(arr*255,0,255).astype('uint8')).save(Path('assets')/(name+'.jpg'),quality=93,subsampling=0,optimize=True)
def field(n,k,ky=None):
 # periodic Fourier synthesis, skew frequency support for longitudinal wear
 ky=ky or k
 spectrum=np.zeros((n,n//2+1),np.complex64)
 for u in [slice(0,ky),slice(n-ky,n)]:
  spectrum[u,:k]=rng.standard_normal((ky,k),dtype='f')+1j*rng.standard_normal((ky,k),dtype='f')
 a=np.fft.irfft2(spectrum).astype('f')
 return a/a.std()
def paint(n):
 h=field(n,522)*.022+field(n,148)*.017
 flake=rng.standard_normal((n,n),dtype='f')
 write('paint_4k',.5+h+.026*flake,.301+h*.21+.008*flake,.958+.014*flake+h*.13)
def weave(n):
 y,x=np.indices((n,n),dtype='f')
 a=(x+y)/16;b=(x-y)/16
 over=(np.floor(a)-np.floor(b))%4<2
 straight=np.where(over,a,b);cross=np.where(over,b,a)
 crown=np.sin(np.pi*(straight%1))**.46
 line=.024*np.sin(12.566*straight*2)
 wrap=.05*np.sin(np.pi*cross)
 jitter=rng.standard_normal((n,n),dtype='f')*.011
 write('twill_2k',.23+.43*crown+line+wrap,.359+.079*over-.074*crown+jitter,.43+.32*crown+.176*over+wrap+line)
def slick(n):
 dust=rng.standard_normal((n,n),dtype='f')
 pits=(field(n,364) > 2.32).astype('f')
 pickup=field(n,133,46)
 wear=field(n,119,4)*.028+field(n,46,15)*.018
 fleck=np.maximum(pickup-1.82,0)*.092
 write('rubber_2k',.484+dust*.065+wear+fleck-pits*.117,.744+dust*.04+wear+fleck,.879+wear+fleck+.051*dust-.147*pits)
def alloy(n):
 lathe=field(n,6,732)*.036
 write('brush_2k',.5+lathe,.32+lathe,.925+lathe)
if __name__=='__main__':
 paint(4096);weave(2048);slick(2048);alloy(2048)
