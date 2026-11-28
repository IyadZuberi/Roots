// Port finder: cycles the ST7735 on each port (shows "P1".."P4") and reports any IO pin change.
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>

SPIClass mySPI(FSPI);
const int CS[4]  = {P1_IO0, P2_IO0, P3_IO0, P4_IO0};
const int RST[4] = {P1_IO1, P2_IO1, P3_IO1, P4_IO1};
const int DC[4]  = {P1_IO2, P2_IO2, P3_IO2, P4_IO2};
const int ALLP[12] = {P1_IO0, P1_IO1, P1_IO2, P2_IO0, P2_IO1, P2_IO2, P3_IO0, P3_IO1, P3_IO2, P4_IO0, P4_IO1, P4_IO2};
int last[12];
int cur = 0;
unsigned long switchAt = 0;

void showOn(int p) {
  Adafruit_ST7735 tft(&mySPI, CS[p], DC[p], RST[p]);
  tft.initR(INITR_MINI160x80);
  tft.setRotation(3);
  tft.fillScreen(tft.color565(0x17, 0x20, 0x2A));
  tft.setTextColor(tft.color565(0xDF, 0xEE, 0xF5));
  tft.setTextSize(4);
  tft.setCursor(40, 24);
  tft.printf("P%d", p + 1);
}

void watchPins() {
  for (int i = 0; i < 12; i++) {
    if (i / 3 == cur) continue;  // skip the port currently driven as a screen
    int v = digitalRead(ALLP[i]);
    if (v != last[i]) {
      Serial.printf("{\"pin\":\"P%d_IO%d\",\"v\":%d}\n", i / 3 + 1, i % 3, v);
      last[i] = v;
    }
  }
}

void setup() {
  Serial.begin(115200);
  mySPI.begin(SCK, MISO, MOSI);
  for (int i = 0; i < 12; i++) { pinMode(ALLP[i], INPUT); last[i] = digitalRead(ALLP[i]); }
}

void loop() {
  if (millis() >= switchAt) {
    for (int i = 0; i < 12; i++) pinMode(ALLP[i], INPUT);
    showOn(cur);
    Serial.printf("{\"screen_try\":\"P%d\"}\n", cur + 1);
    for (int i = 0; i < 12; i++) if (i / 3 != cur) { pinMode(ALLP[i], INPUT); last[i] = digitalRead(ALLP[i]); }
    cur = (cur + 1) % 4;
    switchAt = millis() + 2000;
  }
  watchPins();
  delay(2);
}
