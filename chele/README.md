# Chele Lash — piloto isolado

- /chele/ painel e demonstração; /chele/?reservar=1 página pública (solicitações, sem confirmação automática).
- Reutiliza Firebase e autenticação do Patty, mas grava exclusivamente em chele_lash/studio. Configure CHELE_ALLOWED_EMAILS com emails verificados também autorizados no CRM. Não reutilize a base de clientes ou agenda Gendo sem conciliação.
- Preview é somente leitura para operações autenticadas e reserva pública desativada; demonstração usa sessão local e dados fictícios.
- Produção: cadastrar catálogo/expediente, configurar autorização e validar; habilitar CHELE_PUBLIC_BOOKING=true e configuração enabled somente após reconciliar agendas e validar aviso de privacidade e limites antiabuso. Solicitações pendentes não reservam horário até confirmação transacional.
- Não há WhatsApp automático, PIX integrado, Google Calendar, anamnese, estoque, fidelidade, histórico completo/paginação ou migração nesta versão. Mensagem WhatsApp manual; PWA depende da plataforma/navegador. Não guardar dados reais na demonstração.
- Testes de aceite: sem token 401; email não autorizado 403; preview sem gravação 403; sobreposição confirmada 409; confirmação simultânea; bloqueio; cancelamento; pagamento parcial; reserva sem exposição de dados; dados separados; login e PWA real.

## Confirmação e retornos
- Salvar um atendimento confirmado abre o WhatsApp com mensagem pronta, após o sucesso da gravação; a profissional confirma o envio no aplicativo. Não há envio pela API Meta nem comprovação de entrega. A opção pode ser desmarcada. Demonstração não abre conversas.
- Clientes > Consultar retornos: consulta autenticada dos últimos 90 dias e próximos 60 dias para evitar lembretes de serviços já agendados. Lista retornos até sete dias à frente e atrasados, com convite manual pelo WhatsApp.
- Google Agenda permanece exportação manual por ticket; não há sincronização automática. Não use dados reais em demonstração.
