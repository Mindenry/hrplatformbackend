import logger from './logger';

interface SystemMetrics {
    timestamp: Date;
    uptime: number;
    memory: {
        used: number;
        total: number;
        rss: number;
        external: number;
    };
    cpu: {
        usage: number;
    };
    requests: {
        total: number;
        errors: number;
    };
}

class MonitoringService {
    private startTime: Date;
    private requestCount: number = 0;
    private errorCount: number = 0;

    constructor() {
        this.startTime = new Date();
    }

    incrementRequest() {
        this.requestCount++;
    }

    incrementError() {
        this.errorCount++;
    }

    getMetrics(): SystemMetrics {
        const memoryUsage = process.memoryUsage();
        
        return {
            timestamp: new Date(),
            uptime: process.uptime(),
            memory: {
                used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
                total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
                rss: Math.round(memoryUsage.rss / 1024 / 1024),
                external: Math.round(memoryUsage.external / 1024 / 1024)
            },
            cpu: {
                usage: process.cpuUsage().user / 1000000 // Convert to seconds
            },
            requests: {
                total: this.requestCount,
                errors: this.errorCount
            }
        };
    }

    logMetrics() {
        const metrics = this.getMetrics();
        logger.info('System Metrics', metrics);
    }

    // Log metrics periodically (every 5 minutes)
    startPeriodicLogging(intervalMinutes: number = 5) {
        const intervalMs = intervalMinutes * 60 * 1000;
        setInterval(() => {
            this.logMetrics();
        }, intervalMs);
    }
}

export const monitoringService = new MonitoringService();

// Start periodic logging in production
if (process.env.NODE_ENV === 'production' && process.env.ENABLE_MONITORING === 'true') {
    monitoringService.startPeriodicLogging(5);
}

