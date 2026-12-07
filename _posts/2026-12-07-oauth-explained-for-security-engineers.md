---
title: OAuth 2.0 explained for people who break things
date: 2026-12-07 12:00:00 +0530
categories: [Web Security, OAuth]
tags: [oauth, authorization, pkce]
description: Who talks to whom in an OAuth login, and the four mistakes that keep turning into account takeovers.
---

When you click "Sign in with Google" on some random site, that site never sees your Google password. It gets a short-lived **token** instead. OAuth 2.0 is the set of rules that makes that handover possible, and most of its bugs live in the places where those rules are only half followed.

## The four roles

Every OAuth flow has the same cast. Learn their names once and every bug report becomes easier to read.

| Role | Who it is | Example |
|------|-----------|---------|
| Resource owner | The user | You |
| Client | The app asking for access | A note-taking site |
| Authorization server | Issues tokens after the user agrees | Google's login page |
| Resource server | Holds the data the token unlocks | Google's Calendar API |

OAuth is about **authorization**: letting a client act on your behalf with limited scope. It is not a login protocol by itself. Logging in is what OpenID Connect adds on top.

## The authorization code flow

This is the flow you will meet most often. The client sends the user to the authorization server, the user approves, and the client gets a one-time `code` back on its redirect URI. It then trades that code for tokens on a back channel.

1. The client redirects the browser to the authorization server with a `client_id`, `redirect_uri`, `scope` and `state`
2. The user logs in and approves the request
3. The server redirects back to the client with `?code=...&state=...`
4. The client sends the `code` to the token endpoint and receives an access token

The authorize request looks like this:

```http
GET /authorize?response_type=code
  &client_id=notes-app
  &redirect_uri=https://notes.example/callback
  &scope=calendar.read
  &state=k3j9x0a1
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256 HTTP/1.1
Host: auth.example.com
```

> The code is useless on its own. The whole design depends on who is allowed to redeem it.

### Why PKCE exists

Mobile apps and single page apps cannot keep a client secret. PKCE (RFC 7636) fixes the gap: the client invents a random `code_verifier`, sends only its hash as `code_challenge`, and proves it later by sending the original verifier with the code. A stolen code is worthless without it.

```python
import base64, hashlib, secrets

verifier = secrets.token_urlsafe(64)
digest = hashlib.sha256(verifier.encode()).digest()
challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()

print(challenge)
```

{: .prompt-tip }

> Current security guidance recommends PKCE for every client that uses the code flow, not only public ones.
{: .prompt-tip }

## Four mistakes worth testing for

Most real findings come from a small list. Check these first.

### 1. Loose redirect URI matching

If the server accepts any URL that merely *starts with* the registered one, an attacker can steer the code to a page they control. The comparison must be an exact string match.

### 2. Missing or unchecked `state`

`state` ties the response to the browser that started the flow. Without it, an attacker can feed a victim their own `code` and quietly link the victim's account to the attacker's identity.

### 3. Tokens leaking through URLs

Tokens placed in a URL fragment or query string end up in browser history, logs and `Referer` headers. This is the main reason the old implicit flow is now discouraged.

### 4. Scopes bigger than the feature

A note-taking app asking for `calendar.write` is a smell. Over-broad scopes turn a small bug into a large one.

{: .prompt-warning }

> Only test flows you are authorised to test. Reusing a captured token against someone else's account is an offence in most places.
{: .prompt-warning }

## A short checklist

- Does the server enforce exact `redirect_uri` matching?
- Is `state` random, bound to the session and verified on return?
- Is PKCE required, and is `S256` the only method allowed?
- Are access tokens short-lived and refresh tokens rotated?
- Do the requested scopes match what the feature really needs?

## Where to go next

Read the Security Best Current Practice for OAuth 2.0 (RFC 9700), then pick an open source client and trace one full login in your proxy. Watching the real requests once teaches more than any diagram.
