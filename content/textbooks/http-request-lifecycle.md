# The web request lifecycle: names, transport, caching and trust

## Concept overview

A web page is the result of several cooperating systems. A name must resolve to a service, a transport connection must carry messages, the server must interpret a request, and the browser must turn returned resources into an interface. Saying “the internet is slow” hides which of those stages is failing. A useful engineer can separate them and collect evidence at the correct boundary.

This chapter follows a request for a public course description. It explains DNS, HTTPS, request/response semantics, status codes, validators, origins and browser rendering. The Java example implements a small conditional GET client, while the numerical examples separate connection cost, transfer cost and application work. It does not implement a general browser cache or claim that HTTPS makes application logic trustworthy.

## Beginner explanation

### Names and destinations

A URL identifies more than a hostname. In `https://learn.example:443/courses/java?q=arrays#overview`, the scheme selects HTTPS, the host names a destination, the port identifies the service endpoint, and the path and query identify a resource/request target. The fragment is interpreted by the client and is not sent as part of the HTTP request target. A domain registrar manages registration; DNS resolution maps names through records and delegation. Registration and DNS hosting are related services, not the same operation.

An A record supplies an IPv4 address and an AAAA record an IPv6 address. A CNAME aliases one DNS name to another under DNS's rules. MX concerns mail routing, while TXT stores text used by various verification and policy mechanisms. A browser does not turn a TXT record into an HTTP redirect. DNS caches use time-to-live information, so changes can remain unseen by a client that has a still-valid cached answer.

### Requests and responses

The client sends a method, target, headers and sometimes a body. The server returns a status, headers and sometimes a body. GET requests a representation; POST submits content for processing under the resource's semantics. Status codes distinguish classes of outcomes, but the application must still interpret the response schema. A 200 response containing an HTML login page is not a valid JSON course object merely because the transport succeeded.

## Core theory

### Connection and TLS

For a typical HTTPS connection, the client establishes transport and negotiates TLS before sending protected application data. Certificate validation links the authenticated server identity to the requested name through a trust system. Encryption protects data in transit under that connection's security assumptions. It does not prove that the site has correct authorization, safe database queries or honest content.

Connection reuse changes the timing model. A request can use a connection established by an earlier request, so a waterfall with no new DNS or handshake stage is not evidence that those protocols disappeared. Proxies and connection pools can also make the observed path different from a simple direct client-to-origin sketch.

### HTTP versions and intermediaries

HTTP semantics describe methods, fields and status behavior independently of many framing details. HTTP/2 supports multiplexed streams over a connection, while HTTP/3 uses QUIC transport. Multiplexing does not create infinite bandwidth or eliminate server work. Loss and flow control still matter, and the exact transport behavior differs. An application should not require a particular version merely to send a basic conditional GET unless its environment has that requirement.

A reverse proxy accepts client-facing requests and forwards them to an upstream service. A CDN can serve cached representations near users and can also proxy requests to the origin. The presence of a CDN does not make every response cacheable. Personalized or sensitive content requires an explicit cache policy and an appropriate cache key; accidentally sharing one user's representation with another is a correctness and privacy failure.

### Status and representation contracts

Successful retrieval commonly returns 200 with a representation. A conditional request can receive 304 to indicate that a stored representation can be reused under the validation exchange. A 404 means the target was not found under the server's semantics; a 500 indicates a server-side failure. Redirects require a policy about whether and where to follow them. A client must not assume every status has a body in its preferred format.

Safe and idempotent are protocol concepts, not synonyms. A safe method requests behavior intended to be read-only from the client's perspective, though logging can still occur. Idempotence concerns the intended effect of repeating the same request. It does not mean repeated responses are byte-for-byte identical, and it does not make an arbitrary POST retry safe. The resource contract and any operation key remain important.

## Visual learning

```text
URL -> DNS cache / resolution -> connection -> TLS identity check
                                               |
browser <------ response <------ CDN/proxy <------ HTTP request
   |
   +-> parse HTML -> discover CSS / scripts / images
   +-> style calculation -> layout -> paint / compositing

diagnosis: name failure != transport failure != HTTP error != render failure
```

| Observation | Possible boundary | Useful evidence |
| --- | --- | --- |
| Name cannot resolve | DNS/configuration | Resolver result and record configuration |
| Certificate error | TLS/identity | Requested host, chain and validity details |
| HTTP 500 | Application/upstream | Request ID and server logs |
| HTTP 200 but blank page | Payload/rendering | Content type, console and resource waterfall |
| Old content remains | Cache/deployment | Cache directives, validator and asset version |

## Intermediate explanation

### Freshness and validation

A cache can reuse a fresh response according to its policy, or validate a stored response when needed. An ETag is an opaque validator supplied by the server. A client can send If-None-Match with that value; a 304 response then permits reuse of the stored body for that validation exchange. The validator is not necessarily a content hash and should not be reverse-engineered by a client.

No-cache generally requires validation before reuse; it does not mean “never store.” No-store directs caches not to store the response under that directive. Private restricts storage by shared caches while allowing private-cache behavior under the rest of the policy. These distinctions matter when deploying unfingerprinted JavaScript or serving account data. A real cache also needs to handle relevant request variation, freshness metadata and invalidation rules.

### Origins, cookies and cross-origin reads

An origin is defined by scheme, host and port. Two URLs can share a domain suffix but have different origins. The same-origin policy limits how one origin's scripts interact with another origin's resources. CORS is a server-controlled mechanism that permits selected cross-origin reads in browsers; it is not authentication and does not stop a non-browser client from making a request.

Cookies carry state under their scope and attribute rules. An HttpOnly cookie is not exposed through ordinary document.cookie access, while Secure constrains transmission to secure contexts under cookie rules. SameSite affects cross-site sending behavior. None of these attributes alone proves that an application has a complete defense against every cross-site or script-injection attack. Treat browser policy, credential handling and server authorization as separate controls.

### Rendering and browser tools

After receiving HTML, the browser discovers other resources and builds structures used for styling and rendering. JavaScript can modify the document, and resource dependencies can delay useful rendering. A successful main-document request therefore does not establish that stylesheets, modules, fonts and data requests all succeeded. A wrong MIME type for a module can be a deployment error even when the file exists.

Developer tools expose network timing, status, headers, initiators and console errors. Begin with the failing user action and inspect its dependency chain. A performance audit tool provides useful observations and heuristics, but one score is not a complete explanation of real-user experience. Measure a representative device, connection and task rather than optimizing only a synthetic number.

## Java implementation

```java
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Objects;

public final class HttpLifecycleChapter {
    private HttpLifecycleChapter() {}
    public record CachedText(String etag, String body) {
        public CachedText {
            Objects.requireNonNull(etag, "etag");
            Objects.requireNonNull(body, "body");
        }
    }

    public static CachedText refresh(HttpClient client, URI uri, CachedText previous)
            throws IOException, InterruptedException {
        Objects.requireNonNull(client, "client");
        Objects.requireNonNull(uri, "uri");
        HttpRequest.Builder request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(10)).GET();
        boolean conditional = previous != null && !previous.etag().isBlank();
        if (conditional) request.header("If-None-Match", previous.etag());
        HttpResponse<String> response = client.send(request.build(),
                HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (response.statusCode() == 200) {
            return new CachedText(response.headers().firstValue("ETag").orElse(""),
                    response.body());
        }
        if (response.statusCode() == 304 && conditional) {
            return new CachedText(response.headers().firstValue("ETag")
                    .orElse(previous.etag()), previous.body());
        }
        throw new IOException("Unexpected HTTP status: " + response.statusCode());
    }
}
```

The method expects a UTF-8 text resource whose application contract accepts 200 and conditional 304. It does not implement general cache freshness, Vary processing, authorization, redirect policy or persistent storage. The caller supplies a client with an appropriate redirect policy and must decide whether storing the representation is permitted. Tests use a local server and do not send requests to a public learning or account service.

The previous body is reused only after a conditional request and 304. A 500 is not converted into an empty successful page. InterruptedException is propagated so the caller can apply its interruption policy instead of silently discarding cancellation. These choices keep transport outcomes distinguishable from valid content.

## Worked numerical example

Assume a cold request needs 20 ms for name resolution, 40 ms for transport setup, 40 ms for TLS, 80 ms for server processing and 30 ms for transfer. Under this deliberately simplified sequential model, the total is 210 ms. A warm reused connection can omit the first three costs, leaving roughly 110 ms. Real waterfalls can overlap work and use different transport handshakes, so this sum is a diagnostic model rather than a universal latency formula.

If a cached 200 KB document is unchanged, conditional validation can replace a full-body transfer with a small 304 response. It still incurs a request and validation cost; it is not equivalent to a fresh local cache hit that needs no network exchange. A cache policy should therefore balance freshness requirements against transfer and round-trip costs, rather than assuming “cached” always means instantaneous.

## Advanced explanation

### Retry ambiguity and operation identity

If a client times out after sending a state-changing request, it may not know whether the server committed the change. Retrying can duplicate the effect. A durable operation identifier lets a service recognize a repeated request and return its recorded outcome, provided the identifier is bound to the original request and retained for the required period. A random retry delay alone does not solve duplicate effects.

Read requests have their own consistency questions. A CDN, browser cache and origin can expose different versions at different times. A UI that combines independently cached responses may construct a state that never existed as one coherent snapshot. Versioned resource relationships, explicit invalidation or a combined endpoint can be necessary when the user task requires a consistent view.

### Deployment and failure domains

A static application may serve correct HTML but stale JavaScript because an intermediary retains an older asset. Fingerprinted filenames can make immutable caching practical; unfingerprinted assets require a revalidation/update strategy. A service worker adds another client-side cache layer with its own lifecycle. Diagnosing updates requires identifying which layer supplied the observed response, not merely repeatedly refreshing the page.

TLS can terminate at a proxy, after which a separate connection reaches the origin. The security of that internal hop is a separate deployment decision. Similarly, a certificate matching the public hostname says nothing about whether a backend trusts forwarded headers safely. Architecture diagrams should show trust boundaries and actual termination points instead of drawing one unqualified lock over the whole system.

## Real-life applications

A public syllabus page can often tolerate caching with explicit validation, while a signed-in progress response must follow a policy appropriate to personal data. A learning site with offline books must separate public chapter caches from account APIs. A job-application action should display a confirmed outcome rather than treating the absence of an HTTP exception as proof that an application was accepted.

These examples also guide incident diagnosis. If only one asset version fails, inspect deployment and caches. If every hostname lookup fails, inspect resolution and connectivity before editing application code. If a response is correct in the network panel but absent on screen, inspect parsing, runtime exceptions and state ownership. The request lifecycle narrows the search space.

## Interview preparation

### Basic interview questions

**Is a URL fragment sent to the HTTP server?** Not as part of the request target; it is interpreted by the client. **Does HTTPS guarantee correct authorization?** No; it protects transport and authenticates the server identity under its trust model, while authorization remains application logic.

### Intermediate interview questions

**How do no-cache and no-store differ?** No-cache generally requires validation before reuse; no-store directs non-storage under that directive. **Why can a 200 response still break a page?** Its type or schema may be wrong, dependent resources may fail, or rendering code may throw.

### Advanced interview questions

**Why is ETag treated as opaque?** The server defines the validator; the client needs to return it in a conditional exchange, not infer its internal construction. **Does CORS replace authentication?** No; it controls selected browser cross-origin reads and does not establish a caller's identity or permissions.

### Scenario-based questions

**Users still receive old JavaScript after deployment. What evidence is needed?** Inspect the served URL, cache headers, response source, CDN state and service-worker behavior. **A timed-out POST is retried and creates two records. What is missing?** A retry-safe operation contract, such as a durable request identity with recorded outcome.

### Lead engineer questions

**How should a team test conditional retrieval?** Control server responses and assert the sent validator, body reuse on 304, replacement on 200 and failure behavior for unexpected statuses. **How should latency be reviewed?** Separate queueing, connection, server, transfer, parsing and rendering costs instead of optimizing one aggregate number without evidence.

### Architect questions

**Can every response be cached at the CDN?** No; authorization, variation, freshness and privacy requirements determine whether and how it can be shared. **Where should TLS terminate?** At explicitly chosen boundaries with a documented policy for subsequent hops, identity propagation and forwarded metadata; the answer depends on the threat and operational model.

## Practice and worked answers

### MCQs

1. Which DNS record maps a name to IPv6: A, AAAA, MX or TXT? **AAAA.**
2. Which response permits reuse of a stored body after a matching conditional GET? A: 201; B: 304; C: 404; D: 500. **Answer B.** A valid conditional response reuses the cached representation under its validator contract.
3. What provides transport encryption for an HTTPS POST? A: POST itself; B: a hidden form field; C: TLS; D: the URL fragment. **Answer C.** The method describes HTTP semantics; it does not encrypt the body.
4. What does multiplexing remove automatically? A: database query time; B: authorization work; C: all network latency; D: none of these. **Answer D.** Framing multiple streams does not eliminate application work or propagation delay.

### Short questions

Are `http://example.test` and `https://example.test` the same origin? **No**, because the schemes differ. What body should the example return after a valid 304? **The previous stored body**, with an updated validator if supplied. What does a missing ETag on a successful 200 imply for the next call? **The example cannot send its conditional validator**, so it makes an ordinary GET.

### Long question

Explain why the conditional client does not equate every successful transport exchange with valid content. **Solution:** it checks application-accepted status codes. A 200 supplies a replacement representation; 304 is accepted only when a prior validator was sent; all other statuses fail explicitly. The caller still owns content schema and storage policy. This layered contract prevents an error page from silently becoming a valid cached course description.

### Assignment and practical task

Create a local test server that returns version-one text with an ETag, then 304 for the same validator, then version-two text after a controlled change. **Acceptance criteria:** the client sends the validator, preserves the body on 304, replaces it on 200, and rejects a forced 500. No public endpoint is required. Record the request headers and results so the behavior is reproducible without relying on browser cache heuristics.

### Challenge problem

Two API responses must represent the same syllabus version, but each is cached independently. How can a client avoid combining incompatible versions? **Solution outline:** attach an explicit version to the related resources and require matching versions, use versioned immutable URLs referenced by one manifest, or request a combined consistent representation. Merely giving both responses the same cache duration does not guarantee that they were generated from the same state.

## Common mistakes

Avoid treating registration as DNS resolution, POST as encryption, CORS as authorization, no-cache as no-store, or 200 as proof of a usable UI. Do not assume a warm request performs every cold-connection step. Do not invent retry safety from a timeout. Do not cache personal content under a shared key without a deliberate policy. Do not erase HTTP status distinctions by returning an empty string for every failure.

## Industry practices

Use HTTPS, define response schemas and retry semantics, and separate public caching from account-data policy. Preserve diagnostic request identities without logging unnecessary private payloads. Inspect real dependency waterfalls and measure representative user tasks. Document proxy and TLS boundaries. Test errors and validators with controlled local services, and verify deployment cache behavior after publishing new assets.

## Revision sheet

A request crosses naming, transport, security, HTTP and rendering stages. DNS records and registration have distinct roles. HTTPS protects a connection but does not establish application correctness. Status codes and payload schemas both matter. ETags support validation; cache directives distinguish freshness, validation and storage. Origins depend on scheme, host and port. CORS governs browser reads, not identity. Rendering depends on multiple resources after the main document succeeds. Retry ambiguity requires a domain-level operation contract.

**Follow the layers.** Resolve a name, establish or reuse a connection, negotiate security where required, exchange HTTP messages and process the representation. Browser caches, service workers and intermediaries can change which stages require network work. A successful DNS lookup does not prove the application is reachable. A valid certificate does not prove the application returns correct data. A successful document response does not prove every script, font or API dependency has loaded.

**Read the contract.** Methods, status codes, headers and payload schemas provide different information. Safe methods are intended for read-like semantics; idempotency concerns the intended effect of repeated identical requests, not identical response bytes. The URL fragment is handled by the client and is not part of the request target sent to the server. An origin is a scheme, host and port tuple, so two similar-looking URLs can still cross an origin boundary.

**Cache deliberately.** Freshness allows reuse without contacting the origin. Validation asks whether an existing representation is still suitable. An ETag is an opaque validator, not a timestamp to parse or a cryptographic integrity promise. A 304 response needs a corresponding stored body; it is not an empty replacement representation. No-cache permits storage while requiring validation before reuse; no-store forbids storage under that directive. Private distinguishes shared caches from a user's private cache. The Java example demonstrates one conditional request and is not a complete cache implementation.

**Diagnose and recover.** Break latency into observable stages rather than blaming the browser or database from total duration alone. Multiplexing helps concurrent transport, but bandwidth, server capacity and dependency order still matter. A timeout after a write can mean either failure or a committed operation whose response was lost. Retrying safely requires operation identity or another domain contract. CORS does not authenticate callers, and a browser's blocked read does not prove that the server received no request. Keep these boundaries explicit when interpreting logs and network traces.

## Cheatsheet

| Symptom | Inspect first |
| --- | --- |
| Host unavailable | DNS result, destination and connectivity |
| TLS warning | Name, certificate chain and validity |
| Unexpected content | Status, Content-Type and schema |
| Stale deployment | URL version and every cache layer |
| Cross-origin read blocked | Origin and CORS response policy |
| Duplicate mutation | Operation identity and retry semantics |

## FAQs

**Is HTTP/3 required for a static site?** No; the site should operate under supported HTTP semantics without depending on one framing version. **Does a 304 contain the replacement document?** It is a validation response; the stored representation supplies the body under the exchange. **Can a service worker cache account APIs safely by default?** No such default should be assumed; the application must define a suitable privacy and freshness policy. **Is the Java example a complete cache?** No; it demonstrates conditional retrieval and intentionally leaves broader caching policy to the caller.

## Learning outcomes

The reader can trace a request across the relevant layers, interpret validators and status codes, separate origin policy from authorization, reason about cache and retry trade-offs, and test a conditional client using a controlled local service. These skills make browser and deployment failures diagnosable rather than mysterious.

## References

[RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html) defines HTTP semantics. MDN's [HTTP overview](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview), [caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching), and [same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy) provide platform references. Java 21's [HttpClient API](https://docs.oracle.com/en/java/javase/21/docs/api/java.net.http/java/net/http/HttpClient.html) documents the client used here. The diagnostic model, conditional client and exercises are original examples.
