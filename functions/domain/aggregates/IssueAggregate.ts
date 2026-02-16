import { DomainEvent, IssueCreatedEvent, IssueTransitionedEvent, IssueAssignedEvent } from '../events/IssueEvents';

// Value Objects
export interface IssueKey {
    projectKey: string;
    number: number;
    toString(): string; // "PROJ-123"
}

export class IssueKeyVO implements IssueKey {
    constructor(
        public projectKey: string,
        public number: number
    ) { }

    toString(): string {
        return `${this.projectKey}-${this.number}`;
    }

    static fromString(key: string): IssueKeyVO {
        const [projectKey, number] = key.split('-');
        return new IssueKeyVO(projectKey, parseInt(number));
    }
}

// Issue Aggregate Root
export class IssueAggregate {
    private domainEvents: DomainEvent[] = [];

    constructor(
        public id: string,
        public tenantId: string,
        public projectId: string,
        public issueKey: IssueKey,
        public summary: string,
        public description: string | null,
        public issueTypeId: string,
        public statusId: string,
        public priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
        public assigneeId: string | null,
        public reporterId: string,
        public parentId: string | null,
        public epicId: string | null,
        public storyPoints: number | null,
        public originalEstimate: number | null,
        public remainingEstimate: number | null,
        public timeSpent: number | null,
        public resolution: string | null,
        public resolvedAt: Date | null,
        public dueDate: Date | null,
        public version: number,
        public createdBy: string,
        public updatedBy: string | null,
        public createdAt: Date,
        public updatedAt: Date
    ) { }

    // Factory method for creating new issues
    static create(
        tenantId: string,
        projectId: string,
        projectKey: string,
        issueNumber: number,
        summary: string,
        description: string | null,
        issueTypeId: string,
        statusId: string,
        reporterId: string,
        assigneeId: string | null = null
    ): IssueAggregate {
        const id = crypto.randomUUID();
        const issueKey = new IssueKeyVO(projectKey, issueNumber);
        const now = new Date();

        const issue = new IssueAggregate(
            id,
            tenantId,
            projectId,
            issueKey,
            summary,
            description,
            issueTypeId,
            statusId,
            'MEDIUM',
            assigneeId,
            reporterId,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            1, // version
            reporterId,
            null,
            now,
            now
        );

        // Emit domain event
        issue.addDomainEvent(new IssueCreatedEvent(
            id,
            tenantId,
            {
                issueKey: issueKey.toString(),
                projectId,
                summary,
                issueTypeId,
                reporterId,
                assigneeId: assigneeId || undefined
            }
        ));

        return issue;
    }

    // Business logic: Update summary
    updateSummary(newSummary: string, userId: string): void {
        if (newSummary.trim().length === 0) {
            throw new Error('Summary cannot be empty');
        }

        if (newSummary.length > 500) {
            throw new Error('Summary cannot exceed 500 characters');
        }

        this.summary = newSummary;
        this.updatedBy = userId;
        this.updatedAt = new Date();
    }

    // Business logic: Assign issue
    assign(assigneeId: string, assignedBy: string): void {
        const previousAssignee = this.assigneeId;
        this.assigneeId = assigneeId;
        this.updatedBy = assignedBy;
        this.updatedAt = new Date();

        this.addDomainEvent(new IssueAssignedEvent(
            this.id,
            this.tenantId,
            {
                issueKey: this.issueKey.toString(),
                previousAssigneeId: previousAssignee || undefined,
                newAssigneeId: assigneeId,
                assignedBy
            }
        ));
    }

    // Business logic: Transition status (called by WorkflowEngine)
    transition(
        newStatusId: string,
        transitionName: string,
        userId: string
    ): void {
        const oldStatusId = this.statusId;
        this.statusId = newStatusId;
        this.updatedBy = userId;
        this.updatedAt = new Date();

        this.addDomainEvent(new IssueTransitionedEvent(
            this.id,
            this.tenantId,
            {
                issueKey: this.issueKey.toString(),
                fromStatusId: oldStatusId,
                toStatusId: newStatusId,
                transitionName,
                userId
            }
        ));
    }

    // Business logic: Update story points
    updateStoryPoints(points: number | null, userId: string): void {
        if (points !== null && points < 0) {
            throw new Error('Story points cannot be negative');
        }

        this.storyPoints = points;
        this.updatedBy = userId;
        this.updatedAt = new Date();
    }

    // Business logic: Log time
    logTime(minutes: number, userId: string): void {
        if (minutes <= 0) {
            throw new Error('Time logged must be positive');
        }

        this.timeSpent = (this.timeSpent || 0) + minutes;

        if (this.remainingEstimate !== null) {
            this.remainingEstimate = Math.max(0, this.remainingEstimate - minutes);
        }

        this.updatedBy = userId;
        this.updatedAt = new Date();
    }

    // Domain events management
    private addDomainEvent(event: DomainEvent): void {
        this.domainEvents.push(event);
    }

    getDomainEvents(): DomainEvent[] {
        return [...this.domainEvents];
    }

    clearDomainEvents(): void {
        this.domainEvents = [];
    }

    // Optimistic locking
    incrementVersion(): void {
        this.version++;
    }
}
