// Domain Events for Issue Aggregate
export interface DomainEvent {
    eventType: string;
    aggregateId: string;
    tenantId: string;
    occurredAt: Date;
    data: any;
}

export class IssueCreatedEvent implements DomainEvent {
    eventType = 'issue.created';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            issueKey: string;
            projectId: string;
            summary: string;
            issueTypeId: string;
            reporterId: string;
            assigneeId?: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class IssueTransitionedEvent implements DomainEvent {
    eventType = 'issue.transitioned';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            issueKey: string;
            fromStatusId: string;
            toStatusId: string;
            transitionName: string;
            userId: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class IssueAssignedEvent implements DomainEvent {
    eventType = 'issue.assigned';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            issueKey: string;
            previousAssigneeId?: string;
            newAssigneeId: string;
            assignedBy: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class CommentAddedEvent implements DomainEvent {
    eventType = 'comment.added';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            issueKey: string;
            commentId: string;
            userId: string;
            content: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class AttachmentUploadedEvent implements DomainEvent {
    eventType = 'attachment.uploaded';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            issueKey: string;
            attachmentId: string;
            filename: string;
            fileSize: number;
            uploadedBy: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}
