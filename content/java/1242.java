import java.net.URI;
import java.util.*;
import java.util.concurrent.*;

class Solution {
    public List<String> crawl(String startUrl, HtmlParser htmlParser) {
        String host = URI.create(startUrl).getHost();
        Set<String> seen = new HashSet<>();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        CompletionService<List<String>> completed = new ExecutorCompletionService<>(pool);
        seen.add(startUrl);
        completed.submit(() -> htmlParser.getUrls(startUrl));
        int pending = 1;
        try {
            while (pending > 0) {
                List<String> links = completed.take().get();
                pending--;
                for (String url : links) {
                    if (host.equalsIgnoreCase(URI.create(url).getHost()) && seen.add(url)) {
                        completed.submit(() -> htmlParser.getUrls(url));
                        pending++;
                    }
                }
            }
            return new ArrayList<>(seen);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Crawl interrupted", exception);
        } catch (ExecutionException exception) {
            throw new IllegalStateException("The parser failed", exception.getCause());
        } finally {
            pool.shutdownNow();
        }
    }
}
