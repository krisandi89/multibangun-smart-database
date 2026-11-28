/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SALES_WHATSAPP?: string;
  readonly VITE_SALES_CONTACT_LABEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
