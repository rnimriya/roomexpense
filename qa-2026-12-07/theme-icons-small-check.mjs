// Live check: demo login -> /profile, look for 32px theme circles.
const BASE = "https://roomexpense-seven.vercel.app";
let jar = "";
function storeCookies(res) {
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of set) jar += c.split(";")[0] + "; ";
}
async function main() {
  const csrfRes = await fetch(BASE + "/api/auth/csrf");
  storeCookies(csrfRes);
  const { csrfToken } = await csrfRes.json();
  const body = new URLSearchParams({
    csrfToken,
    email: "alice@example.com",
    password: "password",
    callbackUrl: BASE + "/profile",
    json: "true",
  });
  const loginRes = await fetch(BASE + "/api/auth/callback/credentials", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: jar },
    body,
    redirect: "manual",
  });
  storeCookies(loginRes);
  console.log("login status:", loginRes.status);
  const prof = await fetch(BASE + "/profile", { headers: { Cookie: jar } });
  const html = await prof.text();
  console.log("profile status:", prof.status);
  console.log("has 32px circles:", html.includes("h-[32px]"));
  console.log("has 46px circles (old):", html.includes("h-[46px]"));
  console.log("has gap-2.5:", html.includes("gap-2.5"));
  console.log("has 16px icons:", html.includes("h-[16px]"));
  console.log("has Theme group:", html.includes('aria-label="Theme"'));
  console.log("has visible text labels:", /Dark theme|Light theme|Basic theme/.test(html.replace(/aria-label="[^"]*"/g, "")));
  // Save authed cookies + html for screenshot mirror step
  const fs = await import("fs");
  fs.writeFileSync("/tmp/theme-small-cookies.txt", jar);
  fs.writeFileSync("/tmp/theme-small-profile.html", html);
}
main().catch((e) => { console.error(e); process.exit(1); });
