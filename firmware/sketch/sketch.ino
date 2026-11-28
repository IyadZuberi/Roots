// Roots dial — Axiometa Genesis Mini
// P1 tactile LED button | P2 rotary encoder | P3 ST7735 160x80 screen | P4 passive buzzer (layout found by pin test)
// Serial 115200, one JSON object per line.
//   OUT: {"ev":"turn","d":±1} {"ev":"press"} {"ev":"long"} {"ev":"talk","on":1} {"ev":"hb"}
//   IN : {"scr":"line1|line2|..."}  {"tone":"tick|chime|err"}  {"led":1|0}
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <RotaryEncoder.h>

#define TFT_CS   P3_IO0
#define TFT_RST  P3_IO1
#define TFT_DC   P3_IO2
#define BUZZER   P4_IO1
#define BTN      P1_IO1   // LOW when pressed (built-in pull-up + RC debounce)
#define BTN_LED  P1_IO2
#define ENC_BTN  P2_IO0   // HIGH when pressed (built-in pull-down)
#define ENC_CLK  P2_IO1
#define ENC_DT   P2_IO2

SPIClass mySPI(FSPI);
Adafruit_ST7735 tft = Adafruit_ST7735(&mySPI, TFT_CS, TFT_DC, TFT_RST);
GFXcanvas16 canvas(160, 80);
RotaryEncoder encoder(ENC_CLK, ENC_DT, RotaryEncoder::LatchMode::TWO03);

// Panel is BGR: pass color565(B, G, R). Palette matches the web kiosk.
uint16_t C_BLACK, C_WHITE, C_DIM, C_BLUE, C_GREEN;
unsigned long lastStepAt = 0;

String lines[6];
int nLines = 0;
bool dirty = true;
unsigned long lastDraw = 0;

long lastPos = 0;
bool lastEncBtn = LOW;
unsigned long lastEncBtnTime = 0;
bool lastBtn = HIGH;
unsigned long encDownAt = 0;
bool longSent = false;
unsigned long lastHb = 0;

char rx[129];
int rxLen = 0;

// ---- non-blocking tone sequencer
struct Note { int f; int ms; };
Note seq[3];
int seqLen = 0, seqIdx = 0;
unsigned long noteEnd = 0;

void playSeq(const Note* s, int n) {
  for (int i = 0; i < n && i < 3; i++) seq[i] = s[i];
  seqLen = n; seqIdx = 0; noteEnd = 0;
}
void tickTone() {
  if (seqIdx >= seqLen) return;
  if (millis() >= noteEnd) {
    noTone(BUZZER);
    if (seqIdx < seqLen) {
      tone(BUZZER, seq[seqIdx].f, seq[seqIdx].ms);
      noteEnd = millis() + seq[seqIdx].ms + 10;
      seqIdx++;
    }
  }
}
void cue(const String& name) {
  static const Note TICK[]  = {{2000, 8}};
  static const Note CHIME[] = {{880, 120}, {1320, 180}};
  static const Note ERR[]   = {{220, 300}};
  if (name == "tick") playSeq(TICK, 1);
  else if (name == "chime") playSeq(CHIME, 2);
  else if (name == "err") playSeq(ERR, 1);
}

// ---- screen
int shownYear = 0, animDir = 0;
unsigned long animStart = 0;
const unsigned long ANIM_MS = 160;

void setScreen(const String& s) {
  nLines = 0;
  int start = 0;
  while (nLines < 6) {
    int bar = s.indexOf('|', start);
    lines[nLines++] = bar < 0 ? s.substring(start) : s.substring(start, bar);
    if (bar < 0) break;
    start = bar + 1;
  }
  int y = (lines[0].length() == 4) ? lines[0].toInt() : 0;
  if (y >= 1000) {                                 // a year screen: roll the wheel if the year moved
    if (shownYear && y != shownYear) { animDir = y > shownYear ? 1 : -1; animStart = millis(); }
    shownYear = y;
  } else {
    shownYear = 0;
  }
  dirty = true;
}

// Print words wrapped to `cols` chars per line starting at y; returns next y.
int wrapPrint(const String& text, int y, int cols, int lineH) {
  String word, line;
  String t = text + " ";
  for (unsigned i = 0; i < t.length(); i++) {
    char c = t[i];
    if (c == ' ') {
      if (line.length() + word.length() + (line.length() ? 1 : 0) > (unsigned)cols) {
        if (y + lineH > 80) return y;
        canvas.setCursor(6, y); canvas.print(line); y += lineH; line = word;
      } else {
        line += (line.length() ? " " : "") + word;
      }
      word = "";
    } else word += c;
  }
  if (line.length() && y + lineH <= 80) { canvas.setCursor(6, y); canvas.print(line); y += lineH; }
  return y;
}

bool isYear(const String& s) {
  return s.length() == 4 && isDigit(s[0]) && isDigit(s[1]) && isDigit(s[2]) && isDigit(s[3]);
}


bool isHint(const String& s) {
  return s.startsWith("Click") || s.startsWith("Hold") || s.startsWith("Light") || s.startsWith("Turn");
}

// Black screen, white text. Last line that looks like a hint sits dim at the bottom.
void draw() {
  canvas.fillScreen(C_BLACK);
  canvas.setTextWrap(false);
  int last = nLines;
  String hint = "";
  if (nLines >= 2 && isHint(lines[nLines - 1])) { hint = lines[nLines - 1]; last = nLines - 1; }
  int y = 2;

  if (nLines > 0 && lines[0] == "ROOTS") {                 // home screen
    canvas.setTextSize(3); canvas.setTextColor(C_BLUE);
    canvas.setCursor(35, 8); canvas.print("ROOTS");        // 5 chars * 18 = 90 px, centred
    canvas.fillRect(35, 34, 90, 2, C_GREEN);               // a thin green "ground" line
    y = 42;
    canvas.setTextSize(1);
    for (int i = 1; i < last && y < 70; i++) { canvas.setTextColor(i == 1 ? C_WHITE : C_DIM); y = wrapPrint(lines[i], y, 26, 11); }
  } else if (nLines > 0 && isYear(lines[0])) {             // rolling year wheel
    int yr = lines[0].toInt();
    float t = animDir ? min(1.0f, (millis() - animStart) / (float)ANIM_MS) : 1.0f;
    int off = (int)(animDir * (1.0f - t) * 36);            // slide from the side we turned toward
    canvas.setTextSize(1); canvas.setTextColor(C_DIM);
    canvas.setCursor(4 + off, 12);   canvas.print(yr - 1);
    canvas.setCursor(132 + off, 12); canvas.print(yr + 1);
    canvas.setTextSize(3); canvas.setTextColor(C_WHITE);
    canvas.setCursor(44 + off, 3); canvas.print(lines[0]);
    canvas.fillRect(44, 28, 72, 2, C_BLUE);                // fixed notch: the chosen year
    y = 33;
    for (int i = 1; i < last && y < 70; i++) {
      String l = lines[i];
      bool sel = l.startsWith(">");
      bool opt = sel || l.startsWith("  ");
      if (opt) {
        String label = l.substring(2);
        if (sel) { canvas.fillRoundRect(2, y - 2, 156, 13, 3, C_BLUE); canvas.setTextColor(C_BLACK); }
        else canvas.setTextColor(C_WHITE);
        canvas.setTextSize(1); canvas.setCursor(8, y + 1); canvas.print(label.substring(0, 25));
        y += 15;
      } else {
        canvas.setTextSize(1); canvas.setTextColor(i == 1 ? C_BLUE : C_WHITE);
        y = wrapPrint(l, y, 26, 11);
      }
    }
  } else if (nLines > 0) {                                  // anything else: title + text
    canvas.setTextSize(2); canvas.setTextColor(C_WHITE);
    canvas.setCursor(4, y); canvas.print(lines[0].substring(0, 13));
    y = 22;
    canvas.setTextSize(1);
    for (int i = 1; i < last && y < 70; i++) { canvas.setTextColor(i == 1 ? C_BLUE : C_WHITE); y = wrapPrint(lines[i], y, 26, 11); }
  }
  if (hint.length()) { canvas.setTextSize(1); canvas.setTextColor(C_DIM); canvas.setCursor(4, 71); canvas.print(hint.substring(0, 26)); }
  tft.drawRGBBitmap(0, 0, canvas.getBuffer(), 160, 80);
}

// ---- serial in
String field(const char* buf, const char* key) {
  String s(buf), k = String("\"") + key + "\":\"";
  int a = s.indexOf(k);
  if (a < 0) return "";
  a += k.length();
  int b = s.indexOf('"', a);
  return b < 0 ? "" : s.substring(a, b);
}
void handleLine() {
  rx[rxLen] = 0;
  if (strstr(rx, "\"scr\"")) setScreen(field(rx, "scr"));
  if (strstr(rx, "\"tone\"")) cue(field(rx, "tone"));
  if (strstr(rx, "\"led\":1")) digitalWrite(BTN_LED, HIGH);
  if (strstr(rx, "\"led\":0")) digitalWrite(BTN_LED, LOW);
}
void readSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { if (rxLen > 0) handleLine(); rxLen = 0; }
    else if (c != '\r') { if (rxLen < 128) rx[rxLen++] = c; else rxLen = 129; }  // too long: dropped at newline
    if (rxLen > 128) rxLen = 129;
  }
  if (rxLen == 129) { /* overflowing line: wait for newline then discard */ }
}

void setup() {
  Serial.begin(115200);
  pinMode(BTN, INPUT);
  pinMode(BTN_LED, OUTPUT);
  digitalWrite(BTN_LED, LOW);
  pinMode(ENC_BTN, INPUT);
  mySPI.begin(SCK, MISO, MOSI);
  tft.initR(INITR_MINI160x80);
  tft.setRotation(3);
  C_BLACK = 0x0000; C_WHITE = 0xFFFF;
  C_DIM   = tft.color565(0x80, 0x80, 0x80);  // grey is the same in RGB or BGR
  C_BLUE  = 0xFFFF;  // user asked for plain black + white: accents are white
  C_GREEN = 0xFFFF;
  setScreen("ROOTS|Turn the dial to begin|Every year has a story");
}

void loop() {
  encoder.tick();
  long pos = encoder.getPosition();
  if (pos != lastPos) {
    int d = pos > lastPos ? 1 : -1;
    if (millis() - lastStepAt >= 25) {            // debounce: ignore contact bounce under 25 ms
      Serial.printf("{\"ev\":\"turn\",\"d\":%d}\n", d);
      cue("tick");
      lastStepAt = millis();
    }
    lastPos = pos;                                // one message per detent; bounces are dropped
  }
  if (animDir && millis() - animStart <= ANIM_MS + 40) dirty = true;  // keep drawing until the slide ends

  // Encoder push (active HIGH): short click = "press", hold 700 ms = "long" (back to start).
  bool eb = digitalRead(ENC_BTN);
  if (eb == HIGH && lastEncBtn == LOW && (millis() - lastEncBtnTime > 150)) {
    encDownAt = millis(); longSent = false; lastEncBtnTime = millis();
  }
  if (eb == HIGH && encDownAt && !longSent && millis() - encDownAt >= 700) {
    Serial.println("{\"ev\":\"long\"}");
    longSent = true;
    cue("err");
  }
  if (eb == LOW && lastEncBtn == HIGH && encDownAt) {
    if (!longSent) Serial.println("{\"ev\":\"press\"}");
    encDownAt = 0;
  }
  lastEncBtn = eb;

  // LED button (active LOW): each press = one "talk" toggle. LED is driven by the laptop ({"led":1}).
  bool b = digitalRead(BTN);
  if (b != lastBtn) {
    if (b == LOW) Serial.println("{\"ev\":\"talk\",\"on\":1}");
    lastBtn = b;
  }

  if (millis() - lastHb >= 1000) { Serial.println("{\"ev\":\"hb\"}"); lastHb = millis(); }

  readSerial();
  tickTone();
  if (dirty && millis() - lastDraw > 33) { draw(); dirty = false; lastDraw = millis(); }  // <=30 fps
}
