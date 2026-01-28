# Google Calendar Integration - NestJS

Módulo completo de integração com Google Calendar API usando NestJS, TypeScript e OAuth2.

## 🎯 Funcionalidades

- ✅ **OAuth2 com Google** - Fluxo completo de autenticação e autorização
- ✅ **Persistência de Tokens** - Repository pattern para flexibilidade de armazenamento
- ✅ **Renovação Automática** - Tokens são renovados automaticamente quando expiram
- ✅ **Gerenciamento de Eventos** - Criar, atualizar, buscar e deletar eventos
- ✅ **Sincronização de Compromissos** - Vincular eventos do Google com IDs do sistema
- ✅ **Arquitetura Limpa** - Separação clara de responsabilidades
- ✅ **Tipagem Forte** - DTOs validados com class-validator
- ✅ **Pronto para Produção** - Código robusto com tratamento de erros

## 📦 Instalação

Primeiro, instale as dependências necessárias:

```bash
npm install @nestjs/config googleapis class-validator class-transformer
```

Configure as credenciais do Google no arquivo `.env`:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/google-calendar/oauth/callback
```

### Como obter credenciais do Google

1. Acesse [Google Cloud Console](https://console.cloud.google.com)
2. Crie um novo projeto ou selecione um existente
3. Navegue para **APIs & Services > Library**
4. Ative a **Google Calendar API**
5. Vá para **APIs & Services > Credentials**
6. Clique em **Create Credentials > OAuth client ID**
7. Selecione **Web application**
8. Configure as URIs de redirecionamento:
   - Desenvolvimento: `http://localhost:3000/google-calendar/oauth/callback`
   - Produção: `https://seu-dominio.com/google-calendar/oauth/callback`
9. Copie o Client ID e Client Secret para o `.env`

## 🏗️ Arquitetura

```
src/modules/google-calendar/
├── google-calendar.module.ts          # Módulo principal
├── controller/
│   └── google-calendar.controller.ts  # Endpoints REST
├── service/
│   ├── google-calendar.service.ts     # Lógica de eventos
│   └── google-oauth.service.ts        # Lógica OAuth2
├── repository/
│   ├── google-calendar.repository.ts  # Interface abstrata
│   └── in-memory-google-calendar.repository.ts  # Implementação mock
├── dto/
│   ├── create-event.dto.ts            # DTO de criação
│   ├── update-event.dto.ts            # DTO de atualização
│   └── oauth-callback.dto.ts          # DTO do callback
└── types/
    └── google-calendar.types.ts       # Tipos e interfaces
```

## 🚀 Uso

### Fluxo OAuth2

1. **Iniciar autenticação**
   ```
   GET http://localhost:3000/google-calendar/oauth/start?userId=user123
   ```
   - Redireciona o usuário para autorização do Google

2. **Callback automático**
   - Processa automaticamente após autorização
   - Salva tokens do usuário

3. **Revogar acesso** (opcional)
   ```
   DELETE http://localhost:3000/google-calendar/oauth/revoke?userId=user123
   ```

### Gerenciar Eventos

#### Criar evento

```bash
POST http://localhost:3000/google-calendar/events
Content-Type: application/json

{
  "userId": "user123",
  "appointmentId": "appt456",
  "summary": "Consulta médica",
  "description": "Consulta de rotina",
  "location": "Clínica ABC",
  "start": {
    "dateTime": "2026-02-15T14:00:00-03:00",
    "timeZone": "America/Sao_Paulo"
  },
  "end": {
    "dateTime": "2026-02-15T15:00:00-03:00",
    "timeZone": "America/Sao_Paulo"
  },
  "attendees": [
    {
      "email": "paciente@example.com",
      "displayName": "João Silva"
    }
  ],
  "reminders": {
    "useDefault": false,
    "overrides": [
      {
        "method": "popup",
        "minutes": 30
      }
    ]
  }
}
```

#### Atualizar evento

```bash
PATCH http://localhost:3000/google-calendar/events/{googleEventId}
Content-Type: application/json

{
  "userId": "user123",
  "summary": "Consulta médica - Remarcada",
  "start": {
    "dateTime": "2026-02-16T14:00:00-03:00"
  },
  "end": {
    "dateTime": "2026-02-16T15:00:00-03:00"
  }
}
```

## 📝 Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/google-calendar/oauth/start` | Inicia fluxo OAuth2 |
| GET | `/google-calendar/oauth/callback` | Callback do Google |
| DELETE | `/google-calendar/oauth/revoke` | Revoga acesso |
| POST | `/google-calendar/events` | Cria evento |
| PATCH | `/google-calendar/events/:id` | Atualiza evento |
| POST | `/google-calendar/events/upsert` | Cria ou atualiza |
| GET | `/google-calendar/events/by-appointment` | Busca por appointmentId |
| DELETE | `/google-calendar/events/:id` | Deleta evento |

## 🔄 Substituindo o Repository em Produção

⚠️ **IMPORTANTE**: A implementação `InMemoryGoogleCalendarRepository` é apenas para desenvolvimento. Em produção, substitua por uma implementação persistente.

Ver exemplos completos no código e comentários do módulo.

## 🛠️ Tecnologias

- **NestJS** 11.x
- **TypeScript**
- **googleapis**
- **class-validator**
- **class-transformer**
- **@nestjs/config**

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
