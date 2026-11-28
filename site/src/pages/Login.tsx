import { useState } from "react";
import { api, ApiError } from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { navigate } from "@/lib/route";
import { useSession } from "@/lib/session";

export default function Login() {
  const { setMe } = useSession();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [room, setRoom] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const reg = mode === "register";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim(), r = room.trim();
    if (!n) return setErr("Please enter your name.");
    if (pass.length < 6) return setErr("Your password needs at least 6 characters.");
    if (reg && !r) return setErr("Please name your room.");
    setBusy(true); setErr("");
    try {
      setMe(reg ? await api.register(n, pass, r) : await api.login(n, pass));
      navigate("/room");
    } catch (ex) {
      const s = ex instanceof ApiError ? ex.status : 0;
      setErr(s === 401 ? "That name and password don’t match." : s === 409 ? "That name is taken. Try adding a surname or initial." : ex instanceof ApiError ? ex.message : "Something went wrong.");
    } finally { setBusy(false); }
  };

  return (
    <div className="spotlight grid min-h-[calc(100vh-72px)] place-items-center px-5 py-16">
      <Card className="w-full max-w-lg border-border/60 bg-card/80 backdrop-blur">
        <CardHeader className="gap-3">
          <Tabs value={mode} onValueChange={(v) => { setMode(v as typeof mode); setErr(""); }}>
            <TabsList className="grid h-14 w-full grid-cols-2">
              <TabsTrigger value="login" className="text-base">Sign in</TabsTrigger>
              <TabsTrigger value="register" className="text-base">Make a room</TabsTrigger>
            </TabsList>
          </Tabs>
          <CardTitle className="mt-4 font-heading text-5xl font-normal">{reg ? "Make your room" : "Welcome back"}</CardTitle>
          <CardDescription className="text-base">{reg ? "A private room for your family, care home or group. Its tree grows with every story." : "Sign in to see your tree and storybook."}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} noValidate className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="name" className="text-base">Your name</Label>
              <Input id="name" autoComplete="username" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pass" className="text-base">Password</Label>
              <Input id="pass" type="password" autoComplete={reg ? "new-password" : "current-password"} value={pass} onChange={(e) => setPass(e.target.value)} aria-describedby="pass-hint" />
              <p id="pass-hint" className="text-sm text-muted-foreground">At least 6 characters.</p>
            </div>
            {reg && (
              <div className="grid gap-2">
                <Label htmlFor="room" className="text-base">Name your room</Label>
                <Input id="room" maxLength={80} placeholder="e.g. Khan family" value={room} onChange={(e) => setRoom(e.target.value)} />
              </div>
            )}
            {err && <p role="alert" className="font-semibold text-destructive">{err}</p>}
            <Button type="submit" size="lg" disabled={busy}>{reg ? "Create room" : "Sign in"}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
