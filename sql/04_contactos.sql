-- Contactos de WhatsApp (varios) en la configuración
alter table public.config add column if not exists contactos jsonb not null default '[]';
update public.config set
  contactos = '[{"nombre": "Franco", "whatsapp": "5491127600578"}, {"nombre": "Lauti", "whatsapp": "5491168167098"}]',
  whatsapp = '5491127600578'
where id = 1 and contactos = '[]';
