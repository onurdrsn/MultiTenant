import { DomainEvent } from '../events/IssueEvents';

export interface Sprint {
    id: string;
    tenantId: string;
    boardId: string;
    name: string;
    goal: string | null;
    startDate: Date | null;
    endDate: Date | null;
    completedDate: Date | null;
    state: 'FUTURE' | 'ACTIVE' | 'CLOSED';
    sequence: number;
}

export class SprintStartedEvent implements DomainEvent {
    eventType = 'sprint.started';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            sprintName: string;
            boardId: string;
            startDate: Date;
            endDate: Date;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class SprintCompletedEvent implements DomainEvent {
    eventType = 'sprint.completed';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            sprintName: string;
            boardId: string;
            completedDate: Date;
            totalIssues: number;
            completedIssues: number;
        },
        public occurredAt: Date = new Date()
    ) { }
}

export class IssueAddedToSprintEvent implements DomainEvent {
    eventType = 'sprint.issue_added';

    constructor(
        public aggregateId: string,
        public tenantId: string,
        public data: {
            sprintId: string;
            issueId: string;
            issueKey: string;
        },
        public occurredAt: Date = new Date()
    ) { }
}

// Sprint Aggregate
export class SprintAggregate {
    private domainEvents: DomainEvent[] = [];

    constructor(
        public id: string,
        public tenantId: string,
        public boardId: string,
        public name: string,
        public goal: string | null,
        public startDate: Date | null,
        public endDate: Date | null,
        public completedDate: Date | null,
        public state: 'FUTURE' | 'ACTIVE' | 'CLOSED',
        public sequence: number,
        public createdBy: string,
        public createdAt: Date
    ) { }

    // Factory method
    static create(
        tenantId: string,
        boardId: string,
        name: string,
        goal: string | null,
        sequence: number,
        createdBy: string
    ): SprintAggregate {
        const id = crypto.randomUUID();
        const now = new Date();

        return new SprintAggregate(
            id,
            tenantId,
            boardId,
            name,
            goal,
            null, // startDate
            null, // endDate
            null, // completedDate
            'FUTURE',
            sequence,
            createdBy,
            now
        );
    }

    // Business logic: Start sprint
    start(startDate: Date, endDate: Date): void {
        if (this.state !== 'FUTURE') {
            throw new Error('Only future sprints can be started');
        }

        if (startDate >= endDate) {
            throw new Error('Start date must be before end date');
        }

        this.state = 'ACTIVE';
        this.startDate = startDate;
        this.endDate = endDate;

        this.addDomainEvent(new SprintStartedEvent(
            this.id,
            this.tenantId,
            {
                sprintName: this.name,
                boardId: this.boardId,
                startDate,
                endDate
            }
        ));
    }

    // Business logic: Complete sprint
    complete(totalIssues: number, completedIssues: number): void {
        if (this.state !== 'ACTIVE') {
            throw new Error('Only active sprints can be completed');
        }

        this.state = 'CLOSED';
        this.completedDate = new Date();

        this.addDomainEvent(new SprintCompletedEvent(
            this.id,
            this.tenantId,
            {
                sprintName: this.name,
                boardId: this.boardId,
                completedDate: this.completedDate,
                totalIssues,
                completedIssues
            }
        ));
    }

    // Business logic: Add issue to sprint
    addIssue(issueId: string, issueKey: string): void {
        if (this.state === 'CLOSED') {
            throw new Error('Cannot add issues to closed sprint');
        }

        this.addDomainEvent(new IssueAddedToSprintEvent(
            this.id,
            this.tenantId,
            {
                sprintId: this.id,
                issueId,
                issueKey
            }
        ));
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
}
