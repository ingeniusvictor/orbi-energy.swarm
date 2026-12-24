/* A black hole seen through its own gravity: light paths are integrated around it,
 * so the far side of the disc bends over the top and under the bottom.
 *
 * build: gcc -O3 -march=native -ffast-math -o blackhole blackhole.c -lm
 * usage: blackhole SIZE TILT_DEG WIDTH HOT|COLD > out.rgbaf   (float RGBA, premultiplied)
 */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static float hash(int x, int y) {
  unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return ((h ^ (h >> 16)) & 0xffff) / 65535.f;
}
static float smooth(float t) { return t * t * (3 - 2 * t); }
/* Value noise that closes on itself every `period` cells of the angle. */
static float noise(float a, float r, int period) {
  int ia = (int)floorf(a), ir = (int)floorf(r);
  float fa = smooth(a - ia), fr = smooth(r - ir);
  int a0 = ((ia % period) + period) % period, a1 = (a0 + 1) % period;
  float top = hash(a0, ir) * (1 - fa) + hash(a1, ir) * fa;
  float low = hash(a0, ir + 1) * (1 - fa) + hash(a1, ir + 1) * fa;
  return top * (1 - fr) + low * fr;
}

int main(int argc, char **argv) {
  const int size = atoi(argv[1]), ss = 3;
  const float tilt = atof(argv[2]) * M_PI / 180, width = atof(argv[3]);
  const int hot = !strcmp(argv[4], "HOT");
  const float IN = 2.7f, OUT = 7.4f;
  float *image = calloc(size * size * 4, sizeof(float));
  /* The camera looks down the -z axis at a disc tilted around x. */
  const float nx = 0, ny = cosf(tilt), nz = sinf(tilt);
  for (int py = 0; py < size; py++) for (int px = 0; px < size; px++) {
    float sum[4] = {0};
    for (int s = 0; s < ss * ss; s++) {
      float u = ((px + (s % ss + .5f) / ss) / size - .5f) * width;
      float v = (.5f - (py + (s / ss + .5f) / ss) / size) * width;
      float x = u, y = v, z = 26, vx = 0, vy = 0, vz = -1;
      float hx = y * vz - z * vy, hy = z * vx - x * vz, hz = x * vy - y * vx;
      float h2 = hx * hx + hy * hy + hz * hz;
      float col[3] = {0}, pass = 1, side = x * nx + y * ny + z * nz;
      for (int step = 0; step < 1400 && pass > .01f; step++) {
        float r2 = x * x + y * y + z * z, r = sqrtf(r2);
        if (r < 1.02f) { sum[3] += 1; pass = 0; break; }
        if (z < -26 || r > 60) break;
        float dt = r > 9 ? .22f : .012f * r + .006f;
        float k = -1.5f * h2 / (r2 * r2 * r);
        vx += k * x * dt; vy += k * y * dt; vz += k * z * dt;
        x += vx * dt; y += vy * dt; z += vz * dt;
        float now = x * nx + y * ny + z * nz;
        if (now * side < 0) {
          float d = sqrtf(x * x + y * y + z * z);
          if (d > IN && d < OUT) {
            /* Angle inside the disc plane: x and the in-plane perpendicular. */
            float py2 = -y * nz + z * ny, ang = atan2f(py2, x) / (2 * M_PI) + .5f;
            float swirl = ang + 1.5f / d;
            float t = (d - IN) / (OUT - IN);
            float streak = .45f * noise(swirl * 24, d * 5.5f, 24) + .35f * noise(swirl * 60, d * 13, 60)
              + .2f * noise(swirl * 10, d * 26, 10);
            float dens = powf(1 - t, 1.25f) * smooth(fminf(1, t * 9)) * (.10f + 1.9f * streak * streak * 1.6f);
            /* The side that comes towards us burns brighter. */
            float beta = .62f / sqrtf(d - .9f), toward = x / d;
            float boost = powf(1.f / (1 - beta * -toward), 3.1f);
            float heat = powf(1 - t, 2.4f) * (.35f + .5f * boost) * (.55f + .9f * streak);
            float c0[3], c1[3];
            if (hot) { float a[3] = {1.f, .30f, .06f}, b[3] = {1.f, .93f, .74f}; memcpy(c0, a, 12); memcpy(c1, b, 12); }
            else { float a[3] = {.22f, .26f, 1.f}, b[3] = {.80f, .97f, 1.f}; memcpy(c0, a, 12); memcpy(c1, b, 12); }
            float m = fminf(1, heat * 1.15f), alpha = fminf(1, dens * 1.7f);
            for (int c = 0; c < 3; c++) col[c] += pass * alpha * (c0[c] * (1 - m) + c1[c] * m) * (.34f + .62f * boost);
            sum[3] += pass * alpha;
            pass *= 1 - alpha;
          }
          side = now;
        }
      }
      for (int c = 0; c < 3; c++) sum[c] += col[c];
    }
    for (int c = 0; c < 4; c++) image[(py * size + px) * 4 + c] = sum[c] / (ss * ss);
  }
  fwrite(image, sizeof(float), size * size * 4, stdout);
  return 0;
}
