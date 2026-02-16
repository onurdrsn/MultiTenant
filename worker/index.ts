import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { adapt } from './adapter';

// API V2 Handlers
import * as issuesModule from '../functions/api/v2/issues';
import * as commentsModule from '../functions/api/v2/issues/[key]/comments';
import * as sprintsModule from '../functions/api/v2/sprints';
import * as boardsModule from '../functions/api/v2/boards';
import * as searchModule from '../functions/api/v2/search';
import * as filtersModule from '../functions/api/v2/filters';
import * as customFieldsModule from '../functions/api/v2/custom-fields';
import * as dashboardsModule from '../functions/api/v2/dashboards';
import * as automationRulesModule from '../functions/api/v2/automation-rules';
import * as webhooksModule from '../functions/api/v2/webhooks';
import * as webhookDeliveriesModule from '../functions/api/v2/webhooks/[id]/deliveries';

// Auth Handlers
import * as loginModule from '../functions/api/auth/login';
import * as registerModule from '../functions/api/auth/register';
import * as registerWithInviteModule from '../functions/api/auth/register-with-invite';
import * as verifyModule from '../functions/api/auth/verify';
import * as resendModule from '../functions/api/auth/resend';
import * as authMeModule from '../functions/api/auth/me';

// API V1/General Handlers
import * as meModule from '../functions/api/me';
import * as passwordModule from '../functions/api/me/password';
import * as projectsModule from '../functions/api/projects';
import * as tasksModule from '../functions/api/tasks';
import * as usersModule from '../functions/api/users';
import * as invitesModule from '../functions/api/invites';
import * as inviteIdModule from '../functions/api/invites/[id]';
import * as notificationsModule from '../functions/api/notifications';
import * as settingsModule from '../functions/api/settings';
import * as acceptInviteModule from '../functions/api/accept-invite';
import * as preferencesModule from '../functions/api/preferences';
import * as generalVerifyModule from '../functions/api/verify';

const app = new Hono();

// Global Middleware
app.use('*', cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400,
}));

// --- Routes ---

// API V2
app.all('/v2/webhooks/:id/deliveries*', adapt(webhookDeliveriesModule));
app.all('/v2/webhooks*', adapt(webhooksModule));
app.all('/v2/issues/:key/comments*', adapt(commentsModule));
app.all('/v2/issues*', adapt(issuesModule));
app.all('/v2/sprints*', adapt(sprintsModule));
app.all('/v2/boards*', adapt(boardsModule));
app.all('/v2/search*', adapt(searchModule));
app.all('/v2/filters*', adapt(filtersModule));
app.all('/v2/custom-fields*', adapt(customFieldsModule));
app.all('/v2/dashboards*', adapt(dashboardsModule));
app.all('/v2/automation-rules*', adapt(automationRulesModule));

// Auth
app.all('/auth/login', adapt(loginModule));
app.all('/auth/register', adapt(registerModule));
app.all('/auth/register-with-invite', adapt(registerWithInviteModule));
app.all('/auth/verify', adapt(verifyModule));
app.all('/auth/resend', adapt(resendModule));
app.all('/auth/me', adapt(authMeModule));

// API V1 / General
app.all('/me/password', adapt(passwordModule));
app.all('/me', adapt(meModule));
app.all('/projects*', adapt(projectsModule));
app.all('/tasks*', adapt(tasksModule));
app.all('/users*', adapt(usersModule));
app.all('/invites/:id', adapt(inviteIdModule));
app.all('/invites', adapt(invitesModule));
app.all('/notifications*', adapt(notificationsModule));
app.all('/settings*', adapt(settingsModule));
app.all('/accept-invite', adapt(acceptInviteModule));
app.all('/preferences*', adapt(preferencesModule));
app.all('/verify', adapt(generalVerifyModule));

// 404 Handler
app.all('*', (c) => {
    return c.json({ error: 'Endpoint not found' }, 404);
});

export default app;
