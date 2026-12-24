-- ============================================================
-- New albums start out called Amorecuerdos, and so do existing ones
-- that never changed the old default title.
-- ============================================================

alter table public.albums alter column title set default 'Amorecuerdos';
update public.albums set title = 'Amorecuerdos' where title = 'Our Pages';
