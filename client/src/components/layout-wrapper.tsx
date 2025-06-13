import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface LayoutWrapperProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'centered' | 'full-width';
  padding?: 'none' | 'small' | 'medium' | 'large';
}

export function LayoutWrapper({ 
  children, 
  className, 
  variant = 'default',
  padding = 'medium'
}: LayoutWrapperProps) {
  const baseClasses = "min-h-screen bg-[#F8F9FA]";
  
  const variantClasses = {
    'default': "max-w-7xl mx-auto",
    'centered': "flex items-center justify-center",
    'full-width': "w-full"
  };
  
  const paddingClasses = {
    'none': "",
    'small': "px-4 py-4",
    'medium': "px-4 sm:px-6 lg:px-8 py-8",
    'large': "px-6 sm:px-8 lg:px-12 py-12"
  };

  return (
    <div className={cn(
      baseClasses,
      variantClasses[variant],
      paddingClasses[padding],
      className
    )}>
      {children}
    </div>
  );
}

// Form Layout Component
interface FormLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  backButton?: ReactNode;
  className?: string;
}

export function FormLayout({ 
  children, 
  title, 
  subtitle, 
  actions, 
  backButton,
  className 
}: FormLayoutProps) {
  return (
    <LayoutWrapper className={className}>
      {/* Header Section */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center">
          {backButton}
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50]">{title}</h1>
            {subtitle && (
              <p className="text-[#6C757D] mt-1">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex items-center gap-3">
            {actions}
          </div>
        )}
      </div>

      {/* Form Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-6 sm:p-8">
          {children}
        </div>
      </div>
    </LayoutWrapper>
  );
}

// Card Grid Layout
interface CardGridProps {
  children: ReactNode;
  columns?: 1 | 2 | 3 | 4;
  gap?: 'small' | 'medium' | 'large';
  className?: string;
}

export function CardGrid({ 
  children, 
  columns = 3, 
  gap = 'medium',
  className 
}: CardGridProps) {
  const columnClasses = {
    1: "grid-cols-1",
    2: "grid-cols-1 md:grid-cols-2",
    3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
  };
  
  const gapClasses = {
    'small': "gap-4",
    'medium': "gap-6",
    'large': "gap-8"
  };

  return (
    <div className={cn(
      "grid",
      columnClasses[columns],
      gapClasses[gap],
      className
    )}>
      {children}
    </div>
  );
}

// Responsive Container
interface ResponsiveContainerProps {
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  center?: boolean;
  className?: string;
}

export function ResponsiveContainer({ 
  children, 
  maxWidth = 'lg', 
  center = true,
  className 
}: ResponsiveContainerProps) {
  const maxWidthClasses = {
    'sm': "max-w-sm",
    'md': "max-w-md", 
    'lg': "max-w-lg",
    'xl': "max-w-xl",
    '2xl': "max-w-2xl",
    'full': "max-w-full"
  };

  return (
    <div className={cn(
      maxWidthClasses[maxWidth],
      center && "mx-auto",
      className
    )}>
      {children}
    </div>
  );
}