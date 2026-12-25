-- Seven Hong Kong calendar days including today. Exclude internal QA.
SELECT day, event, target, page, lang, SUM(total) AS actions
FROM daily_counts
WHERE qa=0 AND day BETWEEN date('now', '+8 hours', '-6 days') AND date('now', '+8 hours')
GROUP BY day, event, target, page, lang
ORDER BY day DESC, event, target, actions DESC;
