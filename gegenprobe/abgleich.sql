-- PostgreSQL 16 und SQLite 3. Pro Schlüssel genau eine Seite pro Datenbestand.
-- Kein direkter Join zweier Mehrfachtreffer. Auch identische Duplikate bleiben sichtbar.
WITH
s AS (
    SELECT extern, COUNT(*) AS n, MIN(partner) AS partner, MIN(faellig) AS faellig,
           MIN(waehrung) AS waehrung, MIN(cent) AS cent
    FROM soll GROUP BY extern
),
t AS (
    SELECT extern, COUNT(*) AS n, MIN(partner) AS partner, MIN(faellig) AS faellig,
           MIN(waehrung) AS waehrung, MIN(cent) AS cent
    FROM ist GROUP BY extern
),
schluessel AS (SELECT extern FROM s UNION SELECT extern FROM t),
pruefung AS (
    SELECT k.extern, COALESCE(s.n, 0) AS alt, COALESCE(t.n, 0) AS neu,
        CASE
           WHEN s.n IS NULL THEN 'zusatz'
           WHEN s.n <> 1 THEN 'quelle_mehrfach'
           WHEN t.n IS NULL THEN 'fehlt'
           WHEN t.n <> 1 THEN 'ziel_mehrfach'
           WHEN s.partner IS NULL OR t.partner IS NULL OR s.partner <> t.partner THEN 'kunde'
           WHEN s.waehrung IS NULL OR t.waehrung IS NULL OR s.waehrung <> t.waehrung THEN 'waehrung'
           WHEN s.cent IS NULL OR t.cent IS NULL OR s.cent <> t.cent THEN 'rest'
           WHEN s.faellig IS NULL OR t.faellig IS NULL OR s.faellig <> t.faellig THEN 'frist'
        END AS fehler,
        CASE WHEN s.n=1 THEN s.cent END AS soll_cent, CASE WHEN t.n=1 THEN t.cent END AS ist_cent
    FROM schluessel k LEFT JOIN s ON s.extern=k.extern LEFT JOIN t ON t.extern=k.extern
)
SELECT extern, alt, neu, fehler, soll_cent, ist_cent FROM pruefung
WHERE fehler IS NOT NULL ORDER BY extern;
