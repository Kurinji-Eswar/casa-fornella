import sys
from PIL import Image
for n in '123':
    im=Image.open(f'reference/{n}.webp'); print(n, im.size, im.mode)
