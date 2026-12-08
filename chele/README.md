# Chele Lash — piloto isolado

- /chele/ painel e demonstração; /chele/?reservar=1 página pública (solicitações, sem confirmação automática).
- Reutiliza Firebase e autenticação do Patty, mas grava exclusivamente em chele_lash/studio. Configure CHELE_ALLOWED_EMAILS com emails verificados também autorizados no CRM. Não reutilize a base de clientes ou agenda Gendo sem conciliação.
- Preview é somente leitura para operações autenticadas e reserva pública desativada; demonstração usa sessão local e dados fictícios.
- Produção: cadastrar catálogo/expediente, configurar autorização e validar; habilitar CHELE_PUBLIC_BOOKING=true e configuração enabled somente após reconciliar agendas e validar aviso de privacidade e limites antiabuso. Solicitações pendentes não reservam horário até confirmação transacional.
- Não há WhatsApp automático, PIX integrado, Google Calendar, anamnese, estoque, fidelidade, histórico completo/paginação ou migração nesta versão. Mensagem WhatsApp manual; PWA depende da plataforma/navegador. Não guardar dados reais na demonstração.
- Testes de aceite: sem token 401; email não autorizado 403; preview sem gravação 403; sobreposição confirmada 409; confirmação simultânea; bloqueio; cancelamento; pagamento parcial; reserva sem exposição de dados; dados separados; login e PWA real.