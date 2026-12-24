interface PageHeaderProps {
  children: React.ReactNode;
}

export const PageHeader = ({ children }: PageHeaderProps) => (
  <header className="flex h-20 items-center justify-between md:h-24">
    <h1 className="text-xl font-medium">{children}</h1>
  </header>
);

interface SectionHeaderProps {
  title: string;
  description: string;
}

export const SectionHeader = ({ title, description }: SectionHeaderProps) => (
  <div className="space-y-1">
    <h2 className="text-base font-medium">{title}</h2>
    <p className="text-muted-foreground text-sm">{description}</p>
  </div>
);
