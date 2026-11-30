export interface Module {
    id: number;
    description: string | null;
    authorID: string;
    isOwner: boolean;
}

export interface ModuleInput {
    title: string;
    description : string | null;
}

export interface CurrentUser {
    id: string;
    roles: string[];
}