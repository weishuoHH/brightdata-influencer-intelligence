"""
APScheduler-based task scheduler for recurring scrape jobs.
"""
import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


def start_scheduler():
    if not scheduler.running:
        scheduler.start()
        logger.info("Task scheduler started")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Task scheduler stopped")


def add_recurring_task(task_id: int, interval_minutes: int, job_func, *args, **kwargs):
    """Add or update a recurring scrape job."""
    job_id = f"task_{task_id}"
    # Remove existing job if any
    try:
        scheduler.remove_job(job_id)
    except Exception:
        pass

    scheduler.add_job(
        job_func,
        trigger=IntervalTrigger(minutes=interval_minutes),
        id=job_id,
        args=[task_id],
        replace_existing=True,
        max_instances=1,
    )
    logger.info(f"Scheduled recurring task {task_id} every {interval_minutes} minutes")


def remove_task(task_id: int):
    """Remove a scheduled task."""
    job_id = f"task_{task_id}"
    try:
        scheduler.remove_job(job_id)
        logger.info(f"Removed scheduled task {task_id}")
    except Exception:
        pass
