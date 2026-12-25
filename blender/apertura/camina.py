"""El gato de sombra que pasa por la pared de cada hoja: un ciclo de dieciséis pasos en cuadrícula, con el mismo dibujo que cruza los cuartos en la apertura.
python camina.py    deja pasa.webp en public/cuaderno/alta y en ancha"""
import math, os, sys
import cv2, numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import gato_sombra as G
N, COLS, W, H = 16, 4, 320, 252
A = np.stack([G.sombra(-2.35, .25, 1.55, i / N, cola=.2 + .22 * math.sin(i / N * math.tau), cabeza=-4 + 3 * math.sin(i / N * math.tau * 2 + .6), SS=2) for i in range(N)])
ys, xs = np.where(A.max(0) > .05); A = A[:, max(0, ys.min() - 12):ys.max() + 13, max(0, xs.min() - 12):xs.max() + 13]
C = [cv2.GaussianBlur(cv2.resize(np.pad(a, ((6, 2), (14, 14))), (W, H), interpolation=cv2.INTER_AREA), (0, 0), 1.5) for a in A]
M = np.concatenate([np.concatenate(C[i:i + COLS], 1) for i in range(0, N, COLS)], 0)
for lado in ('alta', 'ancha'):
    cv2.imwrite(os.path.join(AQUI, '..', '..', 'public', 'cuaderno', lado, 'pasa.webp'), (M * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 62])
