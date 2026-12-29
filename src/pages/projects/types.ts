export interface ProjectActions {
    download?: string;
    github?: string;
    visit?: string;
}

export interface ProjectColorScheme {
    title: string;
    version?: string;
    background: string;
    description: string;
    accent?: string;
    border?: string;
    tagBackground?: string;
    tagText?: string;
}

export interface ProjectData {
    folder: string;
    title: string;
    version?: string | number | null;
    description: string;
    tags: string[];
    lastUpdated?: string | number | null;
    thumbnail?: string | null;
    thumbnailAlt?: string | null;
    showThumbnailBackground?: boolean;
    actions?: ProjectActions;
    window?: {
        embed?: string;
        launchLabel?: string;
        paragraphs?: string[];
        controls?: Record<string, string>;
        controlGroups?: Record<string, Record<string, string>>;
        note?: string;
    };
    colors: {
        light: ProjectColorScheme;
        dark: ProjectColorScheme;
    };
}
