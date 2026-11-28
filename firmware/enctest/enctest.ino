// Pin finder: prints any IO change on any port (internal pull-ups on), e.g. {"P2_IO1":0}
const int P[12] = {P1_IO0, P1_IO1, P1_IO2, P2_IO0, P2_IO1, P2_IO2, P3_IO0, P3_IO1, P3_IO2, P4_IO0, P4_IO1, P4_IO2};
int last[12];
void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 12; i++) { pinMode(P[i], INPUT_PULLUP); last[i] = digitalRead(P[i]); }
}
void loop() {
  for (int i = 0; i < 12; i++) {
    int v = digitalRead(P[i]);
    if (v != last[i]) { Serial.printf("{\"P%d_IO%d\":%d}\n", i / 3 + 1, i % 3, v); last[i] = v; }
  }
  delay(1);
}
