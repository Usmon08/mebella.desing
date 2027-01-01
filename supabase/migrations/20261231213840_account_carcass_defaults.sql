alter table public.mebella_account_documents
  drop constraint mebella_account_documents_document_key_check,
  add constraint mebella_account_documents_document_key_check
    check (document_key in ('module-groups','drill-templates','cabinet-presets','rail-defaults','carcass-defaults')
      or document_key ~ '^business:[a-zA-Z0-9_-]{1,100}$'),
  add constraint mebella_account_documents_carcass_defaults_check
    check (document_key <> 'carcass-defaults'
      or document in ('{"thickness":16}'::jsonb, '{"thickness":18}'::jsonb));
