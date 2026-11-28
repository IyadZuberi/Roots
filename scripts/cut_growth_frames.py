r"""Cut the 7 growth stages out of site/src/assets/growth/source.png into transparent frames.

Each frame is 300x525, trunk centred at x=150, ground line at y=395. White sky and the soil
bands are keyed out, so the page draws its own soil and only plant + roots remain.
Run: .venv\Scripts\python scripts\cut_growth_frames.py
"""
from PIL import Image

SRC = "site/src/assets/growth/source.png"
GY, TOP, CW = 545, 150, 300  # ground line in source, crop top, frame width
SEGS = [(0, 110), (143, 192), (223, 307), (328, 425), (440, 576), (584, 755), (758, 1024)]
CX = [52, 160, 264, 376, 507, 668, 893]  # trunk centres (measured from the source)
WHITE, SOIL = (255, 255, 255), [(90, 53, 26), (62, 35, 18), (92, 158, 68)]


def dist(c, ref):
    return max(abs(c[i] - ref[i]) for i in range(3))


def main():
    src = Image.open(SRC).convert("RGB")
    px, (W, H) = src.load(), src.size
    bounds = [0] + [(CX[i] + CX[i + 1]) // 2 for i in range(6)] + [W]
    for i, (a, b) in enumerate(SEGS):
        out = Image.new("RGBA", (CW, H - TOP), (0, 0, 0, 0))
        op = out.load()
        for y in range(TOP, H):
            for x in range(max(0, CX[i] - CW // 2), min(W, CX[i] + CW // 2)):
                c = px[x, y]
                if y < GY:
                    if not a <= x < b:
                        continue
                    alpha = min(255, dist(c, WHITE) * 4)
                else:
                    if not bounds[i] <= x < bounds[i + 1]:
                        continue
                    alpha = min(255, min(dist(c, s) for s in SOIL) * 4)
                if alpha > 8:
                    op[x - (CX[i] - CW // 2), y - TOP] = (*c, alpha)
        out.save(f"site/src/assets/growth/stage{i}.png", optimize=True)
    print("7 frames written; ground y =", GY - TOP)


if __name__ == "__main__":
    main()
