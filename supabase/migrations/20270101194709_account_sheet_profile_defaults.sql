alter table public.mebella_account_documents
  drop constraint mebella_account_documents_document_key_check,
  add constraint mebella_account_documents_document_key_check
    check (document_key in ('module-groups','drill-templates','cabinet-presets','rail-defaults','carcass-defaults','sheet-profile-defaults')
      or document_key ~ '^business:[a-zA-Z0-9_-]{1,100}$'),
  add constraint mebella_account_documents_sheet_profile_defaults_check
    check (document_key <> 'sheet-profile-defaults'
      or (jsonb_typeof(document) = 'object'
        and document - array['LDSP','MDF','Akril'] = '{}'::jsonb
        and octet_length(document::text) <= 1024));
