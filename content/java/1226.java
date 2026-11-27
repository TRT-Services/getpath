import java.util.concurrent.locks.ReentrantLock;

class DiningPhilosophers {
    private final ReentrantLock table = new ReentrantLock(true);

    public void wantsToEat(int philosopher, Runnable pickLeftFork, Runnable pickRightFork,
                           Runnable eat, Runnable putLeftFork, Runnable putRightFork)
            throws InterruptedException {
        table.lockInterruptibly();
        boolean left = false, right = false;
        try {
            pickLeftFork.run(); left = true;
            pickRightFork.run(); right = true;
            eat.run();
        } finally {
            try {
                if (left) putLeftFork.run();
            } finally {
                try { if (right) putRightFork.run(); }
                finally { table.unlock(); }
            }
        }
    }
}
