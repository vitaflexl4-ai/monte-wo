// No browser/view IDs survive in long-term aggregate history. Never sum daily unique IDs.
export const rollupSQL=`INSERT INTO notebook_daily(day,slug,category,source,views,active_seconds,engaged,completed,scroll25,scroll50,scroll75,scroll90)
 SELECT date(started_at),slug,category,source,COUNT(*),SUM(active_seconds),SUM(active_seconds>=30 AND scroll>=50),SUM(active_seconds>=30 AND scroll>=90),SUM(scroll>=25),SUM(scroll>=50),SUM(scroll>=75),SUM(scroll>=90)
 FROM notebook_views WHERE date(started_at)>=date('now','-89 days') AND date(started_at)<date('now')
 GROUP BY date(started_at),slug,category,source
 ON CONFLICT(day,slug,category,source) DO UPDATE SET views=excluded.views,active_seconds=excluded.active_seconds,engaged=excluded.engaged,completed=excluded.completed,scroll25=excluded.scroll25,scroll50=excluded.scroll50,scroll75=excluded.scroll75,scroll90=excluded.scroll90`;
export const purgeSQL="DELETE FROM notebook_views WHERE started_at < datetime('now','-90 days')";

export const refreshSQL="DELETE FROM notebook_daily WHERE day>=date('now','-89 days') AND day<date('now')";
