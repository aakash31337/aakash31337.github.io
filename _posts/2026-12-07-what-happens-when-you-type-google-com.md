---
title: "What Really Happens When You Type google.com: A Security Architect's Breakdown"
date: 2026-12-07 12:00:00 +0530
categories: [First-Principles AppSec, Foundations]
tags: [dns, tls, http, browser, bgp, interview]
description: Every hop between the address bar and the page, and where each one can be attacked or defended. Built for interview depth, with follow-up questions at every step.
---

You type `google.com` and press Enter. About a second later a page is on your screen. In that second, at least ten different systems cooperate, and almost every one of them trusts something it should not trust blindly.

This is the question interviewers use when they want to find out how deep your understanding really goes. A weak answer is "DNS, then TCP, then HTTP." A strong answer explains **why** each step exists, **what breaks** when someone lies at that step, and **who is responsible** for fixing it.

After this post you should be able to:

- walk through the whole journey from memory, in order, in plain words
- name the attack that targets each step and the defense that stops it
- keep going when the interviewer says "and then what?" or "what if the attacker controls that part?"
- adjust the depth of your answer for an intern, a senior engineer or an architect

<figure class="fig">
  <video controls preload="metadata" poster="/assets/img/first-principles-appsec/video-poster.png" width="1280" height="720">
    <source src="/assets/video/first-principles-appsec/what-happens-when-you-type-google-com.mp4" type="video/mp4">
    Your browser cannot play this video. The same story is told in the text below.
  </video>
  <figcaption>Video: the whole journey in about a minute. Watch it first, then read the details.</figcaption>
</figure>

## The map: ten stations

Keep this picture in your head. Every section below is one numbered station on it. In an interview, you can literally draw this on the whiteboard and then zoom into whichever station the interviewer picks.

<figure class="fig">
  <img src="/assets/img/first-principles-appsec/google-request-journey.svg" alt="Infographic with ten numbered stations from pressing Enter to the browser building the page. Each station lists what happens, a typical attack and the matching defense." loading="lazy">
  <figcaption>Infographic: ten stations, each with what happens, how it gets attacked and how it is defended.</figcaption>
</figure>

## The three questions behind every step

Security people do not memorize a list of protocols. They ask the same three questions at every hop. If you remember only one thing from this post, remember these.

1. **Who am I really talking to?** (identity, also called authentication)
2. **Can anyone else read or change this conversation?** (secrecy and integrity)
3. **What can the other side make me do?** (trust boundaries)

Now watch how the whole journey is just these three questions asked over and over:

| Station | Who am I talking to? | Can someone read or change it? | What can the other side make me do? |
|---|---|---|---|
| DNS | The resolver (not proven) | Yes, unless DNSSEC or encrypted DNS | Connect to an IP of its choice |
| TLS | The certificate proves it | No, once the handshake is done | Nothing yet |
| HTTP | Whoever holds the TLS key | No (encrypted) | Run my cookies, parse my headers |
| Browser | A web origin | Scripts can read page data | Run code in my browser |

A good interview answer keeps coming back to this table, even without drawing it.

## Station 1: You press Enter

### What happens

The address bar (browsers call it the **omnibox**) has to decide what you meant. `google.com` could be a search term or a web address. The browser applies rules: no spaces, has a dot, a known top level domain, so it is probably an address. It then fills in the missing parts and builds a full URL:

```
https://google.com/
```

A URL has parts, and the parts matter for security:

```
https://user:pass@google.com:443/search?q=cats#top
scheme   userinfo  host       port path     query  fragment
```

The **host** decides where the browser connects. The **scheme + host + port** together form the **origin**, which becomes the security boundary inside the browser later.

### How it breaks

The oldest trick is to make a URL look like one thing while meaning another.

- **Userinfo trick:** `https://google.com@evil.example/` looks like Google, but everything before the `@` is just a username. The host is `evil.example`.
- **Look-alike domains:** `paypa1.com` (digit one), or characters from other alphabets that look identical to Latin letters. Internationalized domain names travel on the wire as `xn--...` (called punycode).
- **Parser disagreement:** two components (a validator and the actual HTTP client) parse the same URL differently, so a check passes on one meaning and the request goes to another. This is the root cause of many server-side request forgery bypasses.

### How it is defended

- Browsers show the Unicode form of a name only when it passes script-mixing rules, otherwise they show the `xn--` form.
- Safe browsing lists block known phishing hosts.
- Your own code should parse a URL once, with one library, and then use the parsed result. Never validate with one parser and fetch with another.

<details markdown="1">
<summary>Interview follow-ups for Station 1</summary>

**Q: What is the difference between a URL and an origin?**
A URL is the whole address. An origin is only scheme + host + port. `https://google.com` and `https://google.com:8443` are different origins. `http://google.com` is a different origin from `https://google.com`. The browser's same-origin policy is built on this triple.

**Q: How would an attacker abuse URL parsing in a server-side fetch feature?**
They give a URL that the validation code reads as a harmless public host, while the HTTP client reads it as an internal address. Examples are the `@` trick, backslashes, unusual encodings of an IP address (decimal or octal forms), and redirects. The fix is to parse once, resolve the final IP, check that IP against an allowlist, and connect to exactly that IP.

**Q: Why is checking the URL string not enough?**
Because the string is not what gets connected to. DNS can return anything for an allowed-looking name, and redirects can change the destination after the check.

</details>

## Station 2: Local checks before the network

### What happens

Before any packet leaves your machine, the browser asks itself a few cheap questions, in roughly this order:

1. **Is this site on the HSTS list?** HSTS (HTTP Strict Transport Security) tells a browser "only ever use HTTPS for this site." Browsers ship with a built-in **preload list** of sites that were registered for this. If the site is on it, the browser silently rewrites `http://` to `https://` before connecting.
2. **Is there a cached copy?** The HTTP cache may already have the page or its parts.
3. **Is a service worker registered?** A service worker is a script that can intercept requests for a site.
4. **Is the IP already known?** Browser DNS cache, then the operating system cache, then the `hosts` file.
5. **Is a connection already open?** If so, the browser reuses it and skips the next three stations entirely.

### Why HSTS exists

Imagine you type `google.com` without `https://`. The browser first tries plain HTTP. An attacker on the same coffee shop Wi-Fi can answer that first plain request and keep you on HTTP, quietly relaying everything to the real site. This is called **SSL stripping**. You see no warning because you never asked for HTTPS.

HSTS closes that hole, but a normal HSTS header only helps **after** the first successful visit. The very first visit is still exposed. That is why the preload list exists: it protects even the first visit.

### How it breaks

- **First-visit stripping** for a site that is not preloaded and sends HSTS only after the first HTTPS response.
- **Poisoned cache or malicious service worker** that persists after a one-time XSS. A service worker lives until it is removed, so one injected script can become a long-lived man in the middle inside the origin.
- **Hosts file or local malware** that overrides name resolution on the machine itself.

### How it is defended

- Register important domains on the HSTS preload list (with `includeSubDomains` and a long `max-age`). Check your own domain at the public HSTS preload site.
- Modern browsers also offer HTTPS-first modes that try HTTPS before HTTP.
- Treat service worker scope and registration as a security-sensitive feature.

<details markdown="1">
<summary>Interview follow-ups for Station 2</summary>

**Q: If a site sends the HSTS header, is it fully protected?**
No. The header only takes effect after one successful HTTPS visit, and the browser ignores it if it arrives over plain HTTP. The window before the first visit is the gap. Preloading closes it. Also, HSTS expires after `max-age`.

**Q: Can you set `includeSubDomains` safely?**
Only if every subdomain truly supports HTTPS, including old internal tools and forgotten hosts. Turning it on and preloading is hard to undo, so audit first.

**Q: What does HSTS not protect against?**
A stolen or mis-issued valid certificate, a malicious site that has its own valid HTTPS, and anything after the connection is secure, such as XSS.

</details>

## Station 3: DNS turns a name into an address

### What happens

Computers connect to IP addresses, not names. DNS (Domain Name System) is the global lookup that converts one to the other. There are four players:

- **Stub resolver:** the small client built into your OS. It just forwards the question.
- **Recursive resolver:** the server that does the real work. It is your ISP's, your company's, or a public one like `8.8.8.8`.
- **Root, TLD and authoritative servers:** the hierarchy that actually knows the answer.

For a name nobody has asked about recently, the recursive resolver walks the tree from the top. I ran this myself, and the real answers look like this:

```
$ dig @a.root-servers.net google.com A +norec +noall +authority
com.            172800  IN  NS  l.gtld-servers.net.      (root: "ask the .com servers")

$ dig @a.gtld-servers.net google.com A +norec +noall +authority
google.com.     172800  IN  NS  ns2.google.com.          (.com: "ask Google's servers")
google.com.     172800  IN  NS  ns1.google.com.

$ dig @ns1.google.com google.com A +norec
;; flags: qr aa;  ...  ANSWER: 6                        (Google: the real answer)
```

Notice two details. First, the root and `.com` servers do **not** answer your question, they only point you to the next server (a *referral*). Second, the final answer carries the `aa` flag, meaning "authoritative answer, straight from the owner."

The resolver then **caches** the answer for as long as its **TTL** (time to live) says. That is why the second visit is instant, and also why a poisoned cache hurts for so long.

<figure class="fig">
  <img src="/assets/img/first-principles-appsec/dns-resolution.svg" alt="Sequence diagram of DNS resolution: browser asks the recursive resolver, which asks the root server, then the .com server, then Google's name server, and returns the answer to the browser." loading="lazy">
  <figcaption>The full lookup. Referrals (red) point onward, the answer (green) comes from the authoritative server.</figcaption>
</figure>

### Why it is a security problem

Classic DNS has no identity and no integrity. It runs over UDP port 53, in plain text. The resolver accepts the first reply that looks right: same question, same 16-bit **transaction ID**, arriving from the right address and port. Nothing proves the reply came from the real server.

### How it breaks

- **Cache poisoning:** the attacker floods the resolver with forged replies while it waits for the real one. If a forged reply guesses the transaction ID (and port) first, the resolver stores the lie for the whole TTL, and every user of that resolver goes to the attacker. The famous 2008 research on this (often called the Kaminsky attack) showed how practical it was when ports were predictable.
- **DNS hijacking:** changing the answer at its source. A compromised registrar account, stolen name server credentials, or a rogue router that points your devices to a malicious resolver.
- **Subdomain takeover:** `shop.example.com` has a CNAME pointing to a cloud service the company has since deleted. An attacker registers that same cloud resource and now serves content on a real subdomain of the company, with access to cookies scoped to the parent domain and often a valid certificate.
- **DNS rebinding:** a malicious domain first answers with the attacker's IP, so the browser loads the attacker's script. Later the same name answers with an internal address such as `192.168.0.1`. The browser still thinks it is the same origin, so the script can now talk to your router or an internal service.
- **DNS as a covert channel:** data hidden in query names (`secret-data.attacker.example`) leaves networks that block everything else. Defenders watch for long, random-looking names and high query volume.

### How it is defended

| Defense | What it protects | What it does not do |
|---|---|---|
| Source port + transaction ID randomization (and case randomization) | Makes blind forgery very hard | Does not stop an on-path attacker who can see the query |
| **DNSSEC** (signed records, chain of trust from the root) | Proves the answer is authentic and unmodified | Does not hide anything, and the last hop to a non-validating stub is still open |
| **DoH / DoT** (DNS over HTTPS or TLS) | Hides and protects the stub-to-resolver hop | Does not prove the answer is true, only that you talked to your resolver |
| CAA records | Limit which certificate authorities may issue for your domain | Not about DNS spoofing itself, but limits damage |
| Inventory + monitoring of your own records | Catches dangling CNAMEs and unexpected changes | Needs ongoing discipline |
| Registrar lock, MFA on the registrar and DNS account | Stops hijack at the source | |

<details markdown="1">
<summary>Interview follow-ups for Station 3</summary>

**Q: DNSSEC and DoH both "secure DNS." What is the difference?**
DNSSEC gives **authenticity and integrity** of the data: signatures that chain up to the root, so a validating resolver can tell a forged answer. DoH/DoT give **confidentiality and tamper protection on one hop**: from your device to the resolver. They solve different problems and are often used together.

**Q: If everything is over HTTPS anyway, why does DNS spoofing still matter?**
It still breaks availability and can send you to an attacker's server, but without a valid certificate for the real name the attacker cannot complete TLS cleanly. So HTTPS turns DNS spoofing from "silent takeover" into "visible failure." That is also why attackers who control DNS try to obtain a certificate for the victim's name (for example through a domain validation step that relies on DNS), which is exactly what CAA and Certificate Transparency monitoring help catch.

**Q: Why can't DNSSEC just be enabled everywhere?**
It adds operational risk: bad key rollovers can take a whole domain offline, larger responses, and many zones and resolvers do not validate. It also does not protect the last mile unless the stub trusts a validating resolver.

**Q: How do you detect a subdomain takeover risk?**
List all DNS records, resolve every CNAME target, and flag targets that return "not found" at the provider or no longer exist. Automate this, because cloud resources are created and deleted all the time.

**Q: What is a DNS amplification attack and why is DNS good for it?**
DNS replies are much larger than queries, and UDP does not verify the sender's address. An attacker sends small queries with the victim's IP forged as the source and the victim receives large replies. Defenses: block spoofed source addresses at the network edge (BCP 38 style filtering), response rate limiting, and closing open resolvers.

**Q (architect level): Where would you put DNS in your threat model for a company?**
Both sides. Outbound: use controlled resolvers, log queries, block known bad domains, detect tunneling. Inbound (your zones): MFA and locks on the registrar, signed zones if appropriate, short change-control for records, monitoring for unexpected changes, and automated detection for dangling records.

</details>

## Station 4: Packets find a route

### What happens

Now your device knows an IP address, for example one of the several that came back in my test (`142.250.x.x`). Your operating system sends IP packets toward your router, which hands them to your ISP, which hands them across other networks until they reach Google's network.

How do networks know where to send them? **BGP** (Border Gateway Protocol). Each large network (called an autonomous system) announces to its neighbours "I can reach these IP ranges." Neighbours believe the announcement and pass it along.

Large services also use **anycast**: the same IP address is announced from many places in the world, so your packets reach the nearest copy. That is why a Google address "is" in many countries at once.

### How it breaks

- **BGP hijack:** a network announces someone else's IP range (by mistake or on purpose), and traffic flows to it. A well known case is the 2008 incident where a network's announcement for YouTube's address space spread globally and took YouTube offline for hours.
- **Route leak:** a network passes along routes it should not, so traffic takes a strange path through an unprepared network.
- **Local network attacks:** on your own Wi-Fi or LAN, **ARP spoofing** makes your device send traffic for the router to an attacker. Evil-twin Wi-Fi access points do the same at the radio level.
- **Passive observation:** anyone along the path can see metadata: source and destination IP, packet sizes, timing.

### How it is defended

- **RPKI route origin validation:** networks publish signed statements of which network may announce which range, and other networks drop announcements that do not match.
- **Encryption on top (TLS):** the network is assumed hostile. Even if traffic is diverted, the attacker cannot read or change it without a valid certificate.
- **On the LAN:** switch protections (such as dynamic ARP inspection), client isolation, and 802.1X.

The lesson is a design principle you can quote in an interview: **do not rely on the network for security, assume it is hostile and secure the conversation end to end.**

<details markdown="1">
<summary>Interview follow-ups for Station 4</summary>

**Q: If BGP is hijacked, can the attacker read my HTTPS traffic?**
They can receive your packets but cannot read or modify the content without a valid certificate for the name. They can still drop traffic (an outage) and see metadata. A serious attacker who hijacks the routes may try to get a certificate issued for the victim's domain during the hijack, because domain validation also runs over the same network. That is why CAs validate from multiple network vantage points, and why CT monitoring matters.

**Q: Why is anycast useful for defense?**
Attack traffic gets spread across many sites instead of hitting one place, and each site can absorb and filter locally. It also gives users the shortest path.

**Q: What does the network path reveal even with full HTTPS?**
Destination IP, timing, volume. With plaintext DNS and the SNI field in the TLS hello it can also reveal which site you visit.

</details>

## Station 5: Opening a connection

### What happens

Before any request, the two machines must agree they are talking. For TCP this is the **three-way handshake**:

1. Client to server: **SYN** ("I want to talk, my starting number is X")
2. Server to client: **SYN-ACK** ("OK, my starting number is Y, I got X")
3. Client to server: **ACK** ("I got Y")

That costs one round trip. Then TLS runs on top, and in TLS 1.3 costs one more round trip.

Google also speaks **HTTP/3**, which runs on **QUIC** over UDP. QUIC builds its own reliable connection and folds the TLS handshake into the same exchange, so setup is faster. How does the browser know a server supports it? In my test, the server told me in a response header:

```
alt-svc: h3=":443"; ma=2592000
```

This **Alt-Svc** header means "next time, you can reach this site using HTTP/3 on UDP port 443 for the next 2,592,000 seconds (30 days)." Browsers can also learn this from a special DNS record (the HTTPS record) before the first request.

### How it breaks

- **SYN flood:** the attacker sends huge numbers of SYNs (often with forged source addresses). The server keeps half-open state for each one until its memory or connection table is full, and real users cannot connect.
- **Volumetric and amplification floods:** simply more traffic than the target's links can carry.
- **Connection state exhaustion at other layers:** slow request attacks that hold connections open.

### How it is defended

- **SYN cookies:** the server encodes the needed state inside its own SYN-ACK number and stores nothing until the client's final ACK proves the address is real.
- **Anycast and large edge capacity:** absorb and spread the attack.
- **Rate limits, connection limits and timeouts at the edge**, and filtering of spoofed source addresses upstream.

<details markdown="1">
<summary>Interview follow-ups for Station 5</summary>

**Q: Why are the initial sequence numbers random?**
So an off-path attacker cannot guess them and inject packets into your connection or forge a handshake. Predictable numbers made old session-hijacking attacks easy.

**Q: How do SYN cookies work without storing state?**
The server picks its sequence number as a keyed hash of the client address, ports and a coarse timestamp. When the final ACK arrives it recomputes the hash and checks the number. If it matches, the client really received the SYN-ACK, so the address is genuine.

**Q: What are the security trade-offs of QUIC?**
Good: encrypted by default (even most of the transport headers), faster setup, no TCP head-of-line problems. Hard for defenders: network devices that used to inspect TCP cannot see inside, and UDP is easier to use for amplification, so careful handling at the edge is needed. Many enterprises must decide whether to block UDP 443 to force fallback to HTTP/2 for inspection.

**Q: A DDoS is happening. How do you think about it as an architect?**
Layers: absorb (anycast, CDN, scrubbing), filter (rate limits, challenges, reputation), degrade gracefully (serve cached or reduced pages) and shed load on the application side. Also plan who calls whom: upstream providers, the CDN, the incident team.

</details>

## Station 6: The TLS 1.3 handshake

This is the station where most interviews go deepest, so it is the longest.

### What problem is TLS solving?

Two completely different problems:

1. **Encryption:** nobody on the path can read or change the traffic.
2. **Authentication:** the thing at the other end really is `google.com`, not an attacker.

Encryption without authentication is worthless: you could be encrypting your secrets perfectly **to the attacker**. So the handshake does both.

### Step by step

<figure class="fig">
  <img src="/assets/img/first-principles-appsec/tls-handshake.svg" alt="Sequence diagram of the TLS 1.3 handshake: ClientHello, ServerHello, encrypted certificate, CertificateVerify, Finished from both sides, then the encrypted HTTP request." loading="lazy">
  <figcaption>TLS 1.3 handshake. After ServerHello everything is encrypted, including the certificate.</figcaption>
</figure>

1. **ClientHello.** The browser sends: the TLS versions and cipher suites it supports, the **SNI** (the name it wants, `google.com`), the application protocols it can speak (**ALPN**: `h2`, `http/1.1`) and a **key share**: its half of a key exchange (usually an X25519 public key). Modern browsers may also add a post-quantum hybrid key share.
2. **ServerHello.** The server picks the cipher suite and sends its own half of the key exchange. Now both sides combine their private value with the other's public value and compute **the same shared secret**, without that secret ever crossing the wire. This is **ECDHE** (elliptic curve Diffie-Hellman, ephemeral). From this secret both sides derive encryption keys.
3. **Everything after this is encrypted.** The server sends its **certificate chain**, a **CertificateVerify** (a signature that proves it holds the private key matching the certificate) and **Finished** (a check value over the whole handshake).
4. **The browser verifies** and sends its own Finished. The first HTTP request can now travel, protected.

In my test against `google.com` this really was TLS 1.3 with X25519 key exchange and an AEAD cipher. The certificate was for `*.google.com`, issued by **Google Trust Services**, valid until January 2027. The negotiated cipher depends on your client, so your output may differ.

### What the browser checks in the certificate

A certificate is a signed statement: "this public key belongs to this name." The browser verifies:

- **Chain:** the server's certificate was signed by an intermediate, which was signed by a **root** that is already trusted in your browser or OS root store.
- **Name:** the requested hostname appears in the certificate's **Subject Alternative Name** list (the old Common Name field is ignored).
- **Validity:** today's date is inside the certificate's dates.
- **Purpose and signature:** key usage is right and all signatures are valid.
- **Certificate Transparency:** a proof that the certificate was recorded in public, append-only logs.
- **Revocation:** the weakest part. Browsers mostly use compact lists pushed to them by the browser vendor rather than asking the CA live about each site.

### Why TLS 1.3 is better than 1.2

- The handshake needs **one round trip** instead of two.
- Only strong, forward-secret key exchange is allowed. Old RSA key transport and weak ciphers were removed.
- The certificate and most of the handshake are **encrypted**.
- Built-in **downgrade protection** so an attacker cannot easily trick both sides into an older version.

### Forward secrecy, in one picture

Because the key exchange uses fresh temporary keys for each session and throws them away afterwards, stealing the server's long-term private key **later** does not let anyone decrypt traffic that was recorded **earlier**. With the old RSA key transport the same theft would unlock every recorded session.

### How it breaks

- **Mis-issued or rogue certificate:** a CA is tricked, hacked or malicious and issues a valid certificate for a name it should not. This is the nightmare scenario, because every normal check passes.
- **Compromised or enterprise root:** a root installed on the device (by malware or by a company proxy) lets whoever holds it intercept traffic. That is how corporate TLS inspection works, and also how malware does it.
- **Downgrade and stripping:** convincing client and server to use weaker protection, or never starting HTTPS at all (see HSTS).
- **0-RTT replay:** TLS 1.3 allows resumed connections to send data in the very first flight. That "early data" can be replayed by an attacker, so it must only carry requests that are safe to repeat.
- **Implementation bugs:** Heartbleed (2014) was a memory disclosure bug in a widely used TLS library, not a flaw in the protocol.
- **Metadata leaks:** the SNI in the ClientHello is plaintext, so observers learn which site you visit. Encrypted Client Hello (ECH) fixes this where supported.

### How it is defended

| Defense | What it gives you |
|---|---|
| Strict certificate validation, no "ignore errors" buttons in your code | Stops basic MITM |
| **Certificate Transparency** and monitoring of logs for your domains | You find out when anyone gets a certificate for your name |
| **CAA records** | Only the CAs you listed may issue for your domain. Google's own CAA allows `pki.goog` only |
| Short-lived certificates and automated renewal | Smaller damage window, fewer expiry outages |
| **HSTS** (and preload) | No silent fallback to HTTP |
| **Forward secrecy (ECDHE)** | Old recordings stay safe if a key leaks |
| OCSP stapling or browser-pushed revocation lists | Better than hoping clients check live |
| mTLS between internal services | Both sides prove identity, not just the server |

<details markdown="1">
<summary>Interview follow-ups for Station 6</summary>

**Q: Explain TLS to a non-technical person in two sentences.**
TLS makes a private tunnel between your browser and a website. First they prove who they are using a certificate, then they agree on secret keys that nobody else can compute, and then all traffic inside the tunnel is scrambled with those keys.

**Q: What does Diffie-Hellman actually achieve? How can two people agree on a secret over a public channel?**
Each side picks a private number and publishes a public value derived from it. Each side combines its own private number with the other's public value. Because of the math, both arrive at the same result, but an eavesdropper who sees only the two public values cannot compute it in practice. The "E" for ephemeral means new numbers each session.

**Q: If DH gives an encrypted channel, why do we also need certificates?**
Because DH alone does not tell you who you agreed a secret with. An attacker in the middle can do one exchange with you and another with the server (a man-in-the-middle). The certificate and the CertificateVerify signature tie the key exchange to the real identity.

**Q: What is the difference between the certificate and CertificateVerify?**
The certificate is a public statement signed by a CA ("this key belongs to google.com"). CertificateVerify is a fresh signature made by the server with the matching **private** key over this specific handshake. It proves the server really holds that private key right now and not just a copy of the public certificate.

**Q: A CA gets compromised. What protects users?**
Layers: Certificate Transparency makes mis-issuance visible and detectable by the domain owner and by browsers, CAA limits which CAs a well-run CA will issue for, browsers can distrust the CA (as has happened in the past), and revocation lists can be pushed. Older approaches like certificate pinning exist but are risky to operate, so they are now rare on the web.

**Q: What is SNI and why is it a privacy problem?**
Server Name Indication is the hostname the client wants, sent so that one IP can host many sites. It is sent before encryption begins, so network observers can read it. ECH encrypts it, using a key published in DNS.

**Q: What is a downgrade attack and how does TLS 1.3 resist it?**
The attacker tries to push both sides to an older, weaker version or cipher. In TLS 1.3, if a server negotiates an older version it places a special marker in its random value that a TLS 1.3 capable client detects and refuses. Also, the Finished message authenticates the whole handshake, so any tampering with the offered options is detected.

**Q: Why should you never disable certificate verification "just for testing"?**
It silently removes the authentication half of TLS, and that code tends to reach production. Use a test CA instead.

**Q (architect): Where should TLS terminate in your architecture, and what are the risks?**
Usually at the edge load balancer, which then forwards to backends. Risks: traffic inside the network may be plaintext, so anyone inside can read it. Mitigation: re-encrypt to backends, use mTLS and service identity, and keep the number of places that hold private keys small and protected (HSM or key management service).

</details>

## Station 7: The HTTP request

### What happens

The tunnel exists. Now the browser sends the actual request. In HTTP/2 or HTTP/3 it is binary, but conceptually it is still this:

```
GET / HTTP/1.1
Host: google.com
User-Agent: ...
Accept: text/html
Cookie: ...
```

- **Method and path** say what you want.
- **Host** says which site (one server can host many).
- **Cookies** are sent automatically for matching sites, and that automation is the root of several attacks.
- **Headers** carry language, caching info, and more.

HTTP/2 allows many requests over **one connection** at once (multiplexing). HTTP/3 does the same over QUIC.

### How it breaks

- **Request smuggling (desync):** a front-end proxy and a back-end server disagree about where one request ends and the next begins (for example one trusts `Content-Length` and the other `Transfer-Encoding`, or a mistake when translating HTTP/2 to HTTP/1.1). The attacker hides a second request inside the first, and the back end attaches it to the **next user's** request. Result: stolen requests, bypassed access controls, poisoned caches.
- **Host header attacks:** applications that trust `Host` to build links can be tricked into emailing password-reset links that point to an attacker's site.
- **CSRF (cross-site request forgery):** your browser attaches your cookies to a request caused by a different site. The target site cannot tell it was not you.
- **Header and CRLF injection:** user input placed into a header without cleaning can add new headers or even split a response.
- **Trusting client-controlled headers:** `X-Forwarded-For`, `X-Forwarded-Host`, `X-Real-IP` and friends can be set by anyone unless a trusted proxy overwrites them.

### How it is defended

- Use **HTTP/2 end to end** (including to the back end), reject ambiguous requests, and keep the front end and back end on well-maintained parsers.
- **SameSite cookies** (Chrome-based browsers treat cookies without a `SameSite` setting as `Lax`) and anti-CSRF tokens.
- Do not build security decisions from client-supplied headers. Decide which proxies you trust and take the client IP only from them.
- Validate and encode any data that reaches a header.

<details markdown="1">
<summary>Interview follow-ups for Station 7</summary>

**Q: Explain CSRF. Why does it work and how do you stop it?**
Browsers attach cookies automatically to every request for a site, even when the request was triggered from another site's page. So a malicious page can make your browser send a "transfer money" request that carries your valid session. Stop it by making a request provable as intentional: SameSite cookies, a secret token only the real page can read, checking `Origin`/`Referer`, and requiring custom headers or re-authentication for sensitive actions.

**Q: What is the difference between CSRF and XSS?**
CSRF abuses the browser's habit of sending cookies, but the attacker cannot read the response. XSS runs the attacker's code **inside** the victim site's origin, so it can read data and do anything the user can. XSS is much stronger, and it also defeats CSRF tokens because the script can read them.

**Q: What is HTTP request smuggling at a high level, and how would you find it?**
Two HTTP parsers in a chain disagree about message boundaries. You test by sending carefully ambiguous requests and observing timing or response differences between front end and back end. The core defense is making both parse identically (or using HTTP/2 all the way) and rejecting anything ambiguous.

**Q: What do cookie flags do?**
`Secure`: only sent over HTTPS. `HttpOnly`: not readable by JavaScript, so XSS cannot simply steal it. `SameSite`: limits sending on cross-site requests. `Domain` and `Path`: which hosts and URLs receive it. Prefixes like `__Secure-` and `__Host-` make browsers enforce extra rules. Google's own response sets cookies with these flags (I saw `Secure`, `HttpOnly` and `SameSite` in the real response).

**Q: Why is trusting `X-Forwarded-For` dangerous?**
Any client can send that header. If your app uses it for rate limiting, allowlists or logging without checking that it came from your own proxy, an attacker can pretend to be any IP.

</details>

## Station 8: The edge and the back end

### What happens

The request does not go straight to the code that builds the page. It travels through layers:

1. **Edge / reverse proxy / load balancer.** It terminates TLS, applies limits, may run a **WAF** (web application firewall), and picks a healthy server. In my test the response header said `server: gws`, which is Google's own web server software behind that edge.
2. **Application servers.** They run business logic.
3. **Internal services and data stores.** The app calls other services (authentication, search, ads, databases, caches).

Every arrow between layers is a **trust boundary**: the next layer believes certain things the previous one told it.

### How it breaks

- **SSRF (server-side request forgery):** a feature that makes the server fetch a URL for you ("import from URL", "preview this link") can be pointed at internal addresses, such as the cloud provider's metadata endpoint that hands out credentials.
- **Trusting the edge too much:** back ends that accept any request as long as it arrives from "inside" fall apart the moment one internal component is compromised.
- **Broken authorization (IDOR):** `/invoice?id=1001` returns the invoice without checking that it belongs to you. Changing the number shows others' data.
- **WAF bypass:** a WAF is a filter in front, not a fix. Encoding tricks, parsing differences and unusual HTTP can pass through.
- **Cache poisoning:** the edge caches a response keyed on some request fields but the app also uses other fields (an unkeyed header). The attacker plants a bad response that is then served to everyone.

### How it is defended

- **Authorize at every layer and for every object.** Do not assume the front end already checked.
- **Zero trust inside:** service identity, mTLS, least privilege between services.
- **Egress filtering** and an allowlist for server-side fetches. Resolve, validate the final IP, connect to that IP, and do not follow redirects blindly.
- On cloud: use the hardened versions of metadata services that require a token.
- Treat the WAF as an extra layer, not the main control.
- Make sure the cache key includes everything that changes the response.

<details markdown="1">
<summary>Interview follow-ups for Station 8</summary>

**Q: How would you design a safe "fetch this URL" feature?**
Allow only `https`, resolve the hostname yourself, reject private, loopback and link-local ranges (and any alternate encodings), connect directly to the checked IP, limit redirects and re-check each hop, cap response size and time, and run the fetcher in a network segment with no access to internal services or credentials.

**Q: What is the difference between authentication and authorization, and which is more often broken?**
Authentication proves who you are. Authorization decides what you may do. Authorization bugs (missing or inconsistent checks per object or per function) are very common because they have to be implemented correctly in many places, while authentication is usually centralized.

**Q: A load balancer terminates TLS. Is traffic to the back end safe?**
Only if that segment is trusted. Otherwise re-encrypt or use mTLS. Also be careful what the load balancer forwards (original client IP, protocol) and that the back end trusts those headers only from the load balancer.

**Q: Where would you put the WAF and what is it good for?**
At the edge, for blocking known bad patterns, virtual patching while a real fix is built, and rate limiting. It is not good for logic flaws such as IDOR, and a determined attacker can often bypass pattern-based rules.

**Q (principal level): How do you reason about trust boundaries in a distributed system?**
Draw every place where data or a decision crosses from one trust level to another: user to edge, edge to service, service to service, service to datastore, and service to third party. At each crossing, ask four things: who is the caller (identity), may they do this (authorization), is the data valid and safe (input and output handling), and what happens if the other side lies (blast radius).

</details>

## Station 9: The response comes back

### What happens

The server answers with a status, headers and a body. Here is what a real request to `google.com` returns (shortened, cookie values removed):

```
$ curl -sI https://google.com
HTTP/2 301
location: https://www.google.com/
alt-svc: h3=":443"; ma=2592000

$ curl -sI https://www.google.com
HTTP/2 200
content-type: text/html; charset=ISO-8859-1
content-security-policy-report-only: object-src 'none'; base-uri 'self'; script-src 'nonce-...' 'strict-dynamic' ...
x-frame-options: SAMEORIGIN
x-xss-protection: 0
server: gws
set-cookie: ...; Secure; HttpOnly; SameSite=lax
alt-svc: h3=":443"; ma=2592000,...
```

Several things to notice:

- **The 301 redirect.** `google.com` redirects to `www.google.com`. Each redirect is another full request, and each one is a place an attacker could interfere if it were not over HTTPS.
- **Content-Security-Policy (CSP).** It tells the browser which scripts may run. Google's policy uses a **nonce** (a random value that changes on every response) and `strict-dynamic`, so only scripts carrying that nonce, or loaded by such scripts, are trusted. This is "report-only" here, meaning it reports violations instead of blocking them.
- **`x-frame-options: SAMEORIGIN`:** other sites may not put this page in a frame, which blocks clickjacking.
- **`x-xss-protection: 0`:** this **turns off** an old browser filter. That filter was itself found to cause security problems, so the modern advice is to disable it and rely on CSP instead.
- **Cookie flags** (`Secure`, `HttpOnly`, `SameSite`) as discussed.

### How it breaks

- **Missing or weak security headers:** no CSP, no frame protection, no `nosniff`, cookies without flags.
- **Open redirect:** a site that redirects to any URL in a parameter becomes a trusted launch pad for phishing and a stepping stone in OAuth attacks.
- **Cache poisoning / cache deception:** shared caches storing the wrong response for the wrong user, usually from a mismatch about what makes two requests "the same".
- **Content type confusion:** a browser guessing that a file is HTML or script when it was meant as something else. `X-Content-Type-Options: nosniff` stops guessing.
- **Compression side channels** (BREACH style): compressing secrets together with attacker-controlled text can leak the secrets through response size.

### How it is defended

| Header or setting | One-line purpose |
|---|---|
| `Content-Security-Policy` | Only allow scripts and resources you expect |
| `Strict-Transport-Security` | Always use HTTPS |
| `X-Content-Type-Options: nosniff` | Do not guess content types |
| `frame-ancestors` (CSP) or `X-Frame-Options` | Control who may embed you |
| `Referrer-Policy` | Control how much URL leaks to other sites |
| `Cache-Control` set deliberately | `private` for user-specific pages, `no-store` for sensitive ones |
| Cookie flags | `Secure`, `HttpOnly`, `SameSite`, and `__Host-` prefix when possible |

<details markdown="1">
<summary>Interview follow-ups for Station 9</summary>

**Q: How does a nonce-based CSP protect against XSS?**
An injected script tag does not carry the right nonce (the attacker cannot know a value generated per response), so the browser refuses to run it. A nonce must be unpredictable and different every time, or the protection disappears.

**Q: Why might a 302 redirect be a security problem?**
If the destination is controllable (open redirect), attackers use your trusted domain to lead victims elsewhere, and in OAuth flows they can steal codes or tokens through a sloppy `redirect_uri` check. Also, sending sensitive data in the redirect URL leaks it via logs and the Referer header.

**Q: What is the difference between a cache and a shared cache in terms of risk?**
A private browser cache serves only you. A shared cache (CDN or proxy) serves many users, so any user-specific response that is wrongly marked cacheable can be given to someone else.

**Q: What does `HttpOnly` protect against, and what does it not?**
It stops JavaScript from reading the cookie, so a simple XSS cannot copy it. It does not stop XSS from making requests **as** the user, since the browser still attaches the cookie.

**Q: Which headers would you set first on a new site?**
HTTPS with HSTS, a CSP (start in report-only mode, then enforce), `nosniff`, framing protection, a sane `Referrer-Policy`, and correctly flagged cookies.

</details>

## Station 10: The browser builds the page

### What happens

The HTML arrives, and the browser:

1. **Parses** it into the **DOM** (the tree of page elements) and parses CSS.
2. Discovers **sub-resources**: scripts, styles, images, fonts, frames. Each one may need its own DNS lookup, connection and TLS handshake, often to other companies' servers.
3. **Runs JavaScript.** Scripts can change the page, send requests and read data allowed by the browser's rules.
4. **Paints** the result.

Meanwhile the browser enforces its own security model:

- **Same-origin policy (SOP):** a page from one origin cannot read data from another origin. This is why `evil.example` cannot just read your open Gmail tab.
- **CORS:** a way for a server to explicitly relax SOP for specific origins. It is **permission**, not protection: it tells the browser what it may let a page read.
- **Process isolation (site isolation) and sandbox:** each site gets its own operating-system process with limited rights, so a bug in the renderer or a Spectre-style attack is contained.
- **CSP, SRI, frame rules:** as set by the server headers.

### How it breaks

- **XSS (cross-site scripting):** the attacker gets their script to run in the victim site's origin. Then SOP is no help, because the script **is** inside the origin. It can read page data, make authenticated requests and steal anything not protected from JavaScript. The three flavours are stored (saved on the server), reflected (bounced from a request) and DOM-based (the page's own JavaScript writes unsafe data).
- **Clickjacking:** the page is loaded in an invisible frame and the user is tricked into clicking buttons.
- **Third-party script risk:** every script you include runs with your full power. In 2024 a widely used polyfill service domain was sold and began serving malicious code to the sites that embedded it, which shows how one dependency can hit thousands of sites.
- **Misconfigured CORS:** reflecting any origin and allowing credentials lets any website read your authenticated API responses.

### How it is defended

- **Output encoding** for the context (HTML, attribute, JavaScript, URL) and trusted-type style APIs, plus a strict **CSP** as a second line.
- **Subresource Integrity (SRI):** `<script src=... integrity="sha384-...">` makes the browser reject a file whose hash changed.
- Minimize third-party scripts, host critical ones yourself, and sandbox the rest (iframes with the `sandbox` attribute).
- Correct CORS: allowlist specific origins, never combine "any origin" with credentials.
- Frame protection and `SameSite` cookies against clickjacking and CSRF.

<details markdown="1">
<summary>Interview follow-ups for Station 10</summary>

**Q: What does the same-origin policy actually block? Can a page send a request to another origin?**
It can send many kinds of requests (a form post, an image or script load), but it cannot **read** the response unless the other origin permits it through CORS. So SOP mainly protects confidentiality of responses. CSRF exists precisely because sending is allowed.

**Q: CORS is set to `Access-Control-Allow-Origin: *`. Is that always a vulnerability?**
No. It is fine for truly public data with no credentials. It becomes dangerous when the endpoint returns user-specific data. Note that browsers do not allow `*` together with credentials, so the dangerous pattern is code that **reflects whatever origin** the request sends and sets `Allow-Credentials: true`.

**Q: Walk through an XSS from injection to impact. What stops it at each step?**
Injection (input becomes HTML or script): validate input and, more important, encode on output. Execution (browser runs it): CSP blocks inline and unexpected scripts. Impact (steal or abuse): `HttpOnly` stops cookie theft, short sessions limit value, and re-authentication guards sensitive actions.

**Q: Why is XSS in a "harmless" subdomain still serious?**
Cookies can be scoped to the parent domain, and origins on sibling subdomains can sometimes interact (for example through `document.domain` or shared cookies), so a script on one subdomain may reach sessions of another. Also, it is a perfect phishing host with a real company name and certificate.

**Q: What does Site Isolation protect against?**
It keeps different sites in different processes so that a compromised renderer (or a CPU side-channel such as Spectre) cannot read another site's data from memory.

**Q: How would you secure a third-party script you must include (for example an analytics tag)?**
Prefer self-hosting a pinned copy, use SRI when the file is static, restrict what it can do with CSP, load it in a sandboxed frame if possible, and review the vendor. Also monitor for changes to what is served.

</details>

## Put it all together: the mind map

Once you can see the whole system in one picture, follow-up questions stop being scary. Every question is just "zoom into one branch."

<figure class="fig">
  <img src="/assets/img/first-principles-appsec/google-request-mindmap.svg" alt="Mind map with google.com request in the center and six branches: DNS, path, connection, TLS channel, HTTP message and browser. Each branch lists its mechanism, a typical attack and the defense." loading="lazy">
  <figcaption>Mind map of the whole request. Red leaves are attacks, green leaves are defenses.</figcaption>
</figure>

## Hands-on: see it yourself

Do these once. Seeing real output is what turns memorized facts into understanding. All of them are safe because you are only reading from a public site.

```bash
# 1. Follow DNS from the root, one hop at a time
dig @a.root-servers.net google.com A +norec +noall +authority
dig @a.gtld-servers.net google.com A +norec +noall +authority
dig @ns1.google.com google.com A +norec +comments

# 2. Which CAs may issue for this name, and who runs the name servers
dig +short google.com CAA
dig +short google.com NS

# 3. Watch the TLS handshake and the certificate
echo | openssl s_client -connect google.com:443 -servername google.com -tls1_3

# 4. See the protocol, the certificate check and the redirect in one command
curl -sv https://google.com -o /dev/null

# 5. See only the response headers (look for alt-svc, CSP, cookies)
curl -sI https://www.google.com
```

Then, for a deeper look, open **Wireshark**, start a capture, visit a site, and use these display filters one at a time: `dns`, `tcp.flags.syn == 1`, `tls.handshake.type == 1` (ClientHello, read the SNI), and `tls.handshake.type == 2` (ServerHello). Also open your browser's developer tools, Network tab, and look at the **Timing** breakdown of the first request: DNS lookup, initial connection, SSL and waiting are exactly the stations above.

## Interview ladder: how deep to go

Interviewers adjust the level of detail to the role. Use this as a guide for what "good" sounds like at each level, and practice answering out loud.

<details markdown="1">
<summary>Intern or fresher: show the full picture, in order</summary>

**Expected:** all ten stations in the right order, in your own words, with the main reason for each. Know what DNS, TCP, TLS and HTTP are and what HTTPS adds.

**A good answer sounds like:** "The browser first works out the URL and checks HSTS and caches. It asks DNS to turn the name into an IP. It opens a TCP connection, then does a TLS handshake so the traffic is encrypted and the server proves its identity with a certificate. Then it sends the HTTP request, the server replies, and the browser renders the page and runs scripts."

**Typical follow-ups:** What is the difference between HTTP and HTTPS? What is DNS? What does a certificate do? What is a cookie?

</details>

<details markdown="1">
<summary>2 to 3 years: explain the mechanisms and the main attacks</summary>

**Expected:** the recursive vs authoritative lookup path, TCP handshake, what TLS does (key exchange plus certificate), cookies and flags, same-origin policy, and one real attack for each layer.

**Typical follow-ups:** What is a man in the middle and how does TLS stop it? What is the difference between XSS and CSRF? What is HSTS and why was it created? What would you see in the Network tab?

</details>

<details markdown="1">
<summary>5 years: explain trade-offs and detection</summary>

**Expected:** TLS 1.3 vs 1.2 and why, forward secrecy, certificate validation details, CT and CAA, DNSSEC vs DoH, request smuggling basics, CSP and cookies design, and how you would **detect and test** each issue.

**Typical follow-ups:** How would you find a subdomain takeover? How would you test for host header injection? How would you roll out a CSP without breaking the site? What can a network observer see even with HTTPS?

</details>

<details markdown="1">
<summary>7 to 10 years: design and risk</summary>

**Expected:** designing controls, not only naming attacks. Where to terminate TLS, how to isolate services, how to handle certificate lifecycle and revocation at scale, how to design a secure URL fetcher, DDoS strategy, logging and detection for each layer, and how to prioritize across them.

**Typical follow-ups:** Your certificate for a key domain was mis-issued, what is your incident plan? How do you migrate to HSTS preload safely? How would you design service-to-service authentication? What would you log to catch DNS tunneling?

</details>

<details markdown="1">
<summary>Principal or architect: trust, failure and organization</summary>

**Expected:** a threat model for the whole path, in terms of **trust boundaries and failure modes**, and the ability to say which layer should carry which control and why. Defense in depth without duplication, how decisions change with business risk, and how to make the secure path the easy path for teams.

**Typical follow-ups:** If a single layer fails (say a CA, a CDN or a DNS provider), what is the blast radius and how do we limit it? Which of these controls would you require on every team and which would you leave to teams to decide? How do you measure that the controls actually work? How do you handle the risk of a third-party dependency that every page loads?

</details>

### The same question through different roles

| Role | What they look at in this journey |
|---|---|
| **Red teamer / pentester** | Where is trust placed without proof? Parser differences, forgotten subdomains, internal-only assumptions, third-party scripts |
| **Application security engineer** | Headers, cookies, CSP, authorization on each object, safe handling of URLs and input |
| **Security architect** | Where TLS ends, how services authenticate each other, blast radius if one layer is compromised, key and certificate lifecycle |
| **Defender / SOC** | What logs exist at each station, what normal looks like, what DNS and TLS metadata reveal about an intruder |

## Common misconceptions (and the right answer)

- **"HTTPS means the site is safe."** HTTPS means the connection is private and the domain is the one in the certificate. A phishing site can have a perfectly valid certificate.
- **"HTTPS hides which site I visit."** Not entirely. Plain DNS and the SNI field can still reveal the domain, unless encrypted DNS and ECH are used. The path and content are hidden.
- **"DNS is just a phone book."** It decides where you connect, so whoever controls the answer controls the destination.
- **"A WAF protects the application."** It reduces some risk but cannot fix logic bugs and is bypassable.
- **"Cookies only go to the site that set them."** They are scoped by domain and path, so they can go to many subdomains, and they are sent even on requests triggered by other sites unless `SameSite` says otherwise.
- **"TLS goes all the way to the server code."** It usually ends at the edge. What happens after that is your design.
- **"A VPN makes everything secure."** It moves trust from your local network to the VPN provider. It does not fix a vulnerable website.

## Revision cheat sheet

| # | Station | Key fact | Classic attack | Key defense |
|---|---|---|---|---|
| 1 | URL parsing | Origin = scheme + host + port | Look-alike URLs, parser mismatch | Parse once, IDN rules, safe browsing |
| 2 | Local checks | HSTS preload rewrites to HTTPS | SSL stripping on first visit | HSTS + preload, HTTPS-first |
| 3 | DNS | Root, TLD, authoritative, cached by TTL | Cache poisoning, hijack, dangling CNAME | DNSSEC, DoH/DoT, record monitoring |
| 4 | Routing | BGP trusts announcements, anycast spreads load | BGP hijack, ARP spoofing | RPKI, TLS end to end |
| 5 | Connection | SYN, SYN-ACK, ACK; QUIC on UDP | SYN flood | SYN cookies, anycast, rate limits |
| 6 | TLS 1.3 | ECDHE keys + certificate identity | Rogue cert, MITM, downgrade | CT, CAA, forward secrecy, HSTS |
| 7 | HTTP request | Cookies are sent automatically | Smuggling, CSRF, host header abuse | One parser, SameSite, tokens |
| 8 | Edge and back end | Every hop is a trust boundary | SSRF, IDOR, cache poisoning | Authorize per hop, egress filter, mTLS |
| 9 | Response | Headers tell the browser the rules | Missing headers, open redirect | CSP, nosniff, cookie flags |
| 10 | Browser | Same-origin policy and process isolation | XSS, clickjacking, bad third-party script | CSP, SRI, sandbox, correct CORS |

## The 60-second answer

If an interviewer says "walk me through it" and gives you a minute, this is a strong version:

> "First the browser parses the URL, checks HSTS and its caches. Then DNS: the recursive resolver walks root, then `.com`, then Google's authoritative servers, and caches the answer. The packets travel over BGP-routed networks to the nearest anycast Google edge. A TCP handshake or a QUIC connection starts, then TLS 1.3: ECDHE gives both sides fresh keys with forward secrecy, and the certificate chain plus CertificateVerify prove the server's identity, which the browser checks against its roots, the name and Certificate Transparency. Inside that tunnel the browser sends the HTTP request with cookies. The edge terminates TLS and routes it to backends, which authorize and build the response. The response comes with security headers like CSP and cookie flags, and the browser parses it into a DOM, loads sub-resources, and runs scripts inside the same-origin policy and process isolation. At every step the question is: who am I talking to, can someone read or change it, and what can the other side make me do."

Then stop talking and let them choose which station to dig into. You now have a follow-up for every one.

## What comes next in this series

This post is the foundation. The next ones take each station and go one level deeper, from the attacker's side and then the architect's side. Each one will follow the same pattern: how it works, how it breaks, how it is defended, and the follow-up questions with model answers.
