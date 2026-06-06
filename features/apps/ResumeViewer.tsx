import React, { useState } from 'react';
import { Download, ZoomIn, ZoomOut, Mail, Github, Linkedin, MapPin, Globe, ExternalLink, Printer, Award } from 'lucide-react';

// Mock RetroButton inside this file in case imports are adjusted
// This ensures the component runs reliably in any environment.
const RetroButton: React.FC<{
    size?: 'sm' | 'md' | 'lg';
    variant?: 'primary' | 'secondary';
    icon?: React.ReactNode;
    onClick?: () => void;
    children: React.ReactNode;
}> = ({ size = 'md', variant = 'primary', icon, onClick, children }) => {
    const sizeClasses = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-4 py-2 text-sm';
    const variantClasses = variant === 'primary' 
        ? 'bg-stone-900 text-white hover:bg-stone-800 border-stone-900' 
        : 'bg-white text-stone-900 hover:bg-stone-50 border-stone-200';

    return (
        <button 
            onClick={onClick} 
            className={`font-mono border font-bold flex items-center gap-1.5 rounded shadow-[1px_1px_0px_rgba(0,0,0,0.9)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all ${sizeClasses} ${variantClasses}`}
        >
            {icon}
            {children}
        </button>
    );
};

interface WindowDef {
    id: string;
    title: string;
}

interface ResumeViewerProps {
    win?: WindowDef;
}

export const ResumeViewer: React.FC<ResumeViewerProps> = ({ win }) => {
    const [zoom, setZoom] = useState(1);
    const RESUME_URL = 'https://ik.imagekit.io/flamefoxeswyvernp/lecogito/personal/Resume_LeThanhPhong_SE_7P6huud1M.pdf';

    const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 1.4));
    const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.6));

    return (
        <div className="flex flex-col h-full bg-stone-100 relative overflow-hidden select-none">
            {/* Toolbar */}
            <div className="h-12 bg-white border-b border-stone-200 flex items-center justify-between px-4 shrink-0 shadow-sm z-20 font-mono">
                <div className="flex items-center gap-2">
                    <span className="text-stone-400 text-xs font-bold tracking-wider mr-2">PDF_VIEWER_V1.1</span>
                    <div className="h-4 w-px bg-stone-200 mx-2" />
                    <button 
                        onClick={handleZoomOut} 
                        className="p-1.5 rounded hover:bg-stone-100 text-stone-600 transition-colors" 
                        title="Zoom Out"
                    >
                        <ZoomOut size={16} />
                    </button>
                    <span className="text-xs text-stone-500 w-12 text-center select-none">{Math.round(zoom * 100)}%</span>
                    <button 
                        onClick={handleZoomIn} 
                        className="p-1.5 rounded hover:bg-stone-100 text-stone-600 transition-colors" 
                        title="Zoom In"
                    >
                        <ZoomIn size={16} />
                    </button>
                </div>
                
                <div className="flex items-center gap-2">
                    <RetroButton 
                        size="sm" 
                        variant="secondary" 
                        icon={<Printer size={14} />}
                        onClick={() => window.open(RESUME_URL, '_blank')}
                    >
                        Print
                    </RetroButton>
                    <RetroButton 
                        size="sm" 
                        variant="primary" 
                        icon={<Download size={14} />}
                        onClick={() => window.open(RESUME_URL, '_blank')}
                    >
                        Download
                    </RetroButton>
                </div>
            </div>

            {/* Scrollable Viewport */}
            <div className="flex-1 overflow-auto bg-stone-200 p-8 relative flex justify-center">
                {/* Desk Texture Overlay */}
                <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[url('https://www.transparenttextures.com/patterns/dark-leather.png')]" />

                {/* Paper Container (Formatted exactly to standard 210mm x 297mm A4 scale) */}
                <div 
                    className="bg-white shadow-[0_10px_30px_rgba(0,0,0,0.15)] transition-transform duration-200 ease-out origin-top border border-stone-300"
                    style={{ 
                        width: '210mm', 
                        minHeight: '297mm', 
                        transform: `scale(${zoom})`,
                        marginBottom: '40px'
                    }}
                >
                    {/* Resume Content */}
                    <div className="p-[12mm] h-full flex flex-col font-sans text-stone-800 leading-relaxed text-left">
                        
                        {}
                        {/* Header */}
                        <header className="border-b-4 border-stone-800 pb-4 mb-5 flex justify-between items-end">
                            <div>
                                <h1 className="text-3xl font-extrabold uppercase tracking-tight text-stone-900">Le Thanh Phong</h1>
                                <h2 className="text-xs font-bold text-stone-500 font-mono uppercase tracking-widest mt-1">
                                    Software Architect & Full Stack Developer
                                </h2>
                            </div>
                            <div className="text-right text-[11px] text-stone-600 space-y-0.5 font-medium">
                                <div className="flex items-center justify-end gap-1.5">
                                    <span>Ho Chi Minh City, VN</span>
                                    <MapPin size={11} className="text-stone-400" />
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                    <a href="mailto:phonglethanh2@gmail.com" className="hover:text-stone-900 transition-colors underline decoration-stone-200">
                                        phonglethanh2@gmail.com
                                    </a>
                                    <Mail size={11} className="text-stone-400" />
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                    <a href="https://github.com/xWyvernPx" target="_blank" rel="noopener noreferrer" className="hover:text-stone-900 transition-colors underline decoration-stone-200">
                                        github.com/xWyvernPx
                                    </a>
                                    <Github size={11} className="text-stone-400" />
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                    <a href="https://linkedin.com/in/thanhphong2506" target="_blank" rel="noopener noreferrer" className="hover:text-stone-900 transition-colors underline decoration-stone-200">
                                        linkedin.com/in/thanhphong2506
                                    </a>
                                    <Linkedin size={11} className="text-stone-400" />
                                </div>
                            </div>
                        </header>

                        {/* Two Column Layout */}
                        <div className="flex gap-6 flex-1">
                            
                            {}
                            {/* Left Side Column */}
                            <div className="w-[28%] flex flex-col gap-5 border-r border-stone-200 pr-5">
                                {/* Skills Inventory */}
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-2 text-stone-900">
                                        Skills Inventory
                                    </h3>
                                    <div className="flex flex-wrap gap-1">
                                        {[
                                            'React', 'Recoil', 'Preact', 'TypeScript', 'Node.js', 
                                            'Java', 'Spring Boot', '.NET', 'Angular', 'TimescaleDB', 
                                            'PostgreSQL', 'Elasticsearch', 'Docker', 'Kubernetes', 'AWS', 'Redis'
                                        ].map(skill => (
                                            <span key={skill} className="px-1.5 py-0.5 bg-stone-100 text-stone-700 text-[9px] font-bold uppercase border border-stone-200 rounded-sm">
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </section>

                                {/* Education */}
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-2 text-stone-900">
                                        Education
                                    </h3>
                                    <div>
                                        <div className="font-bold text-xs text-stone-900">FPT University</div>
                                        <div className="text-[9px] text-stone-500 italic">2019 - 2023</div>
                                        <div className="text-[10px] text-stone-700 mt-0.5 font-medium">B.S. in Software Engineering</div>
                                        <div className="text-[9px] text-stone-900 font-bold mt-1 bg-stone-100 px-1 py-0.5 inline-block rounded-sm">
                                            GPA: 3.4 / 4.0 (Honor)
                                        </div>
                                    </div>
                                </section>

                                {/* Rare Loot / Awards */}
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-2 text-stone-900">
                                        Rare Loot & Awards
                                    </h3>
                                    <div className="space-y-3">
                                        <div>
                                            <div className="font-bold text-[10px] text-stone-900 leading-tight">
                                                VP Bank Hackathon 2026
                                            </div>
                                            <div className="text-[9px] text-stone-500 italic">Sr. Track Finalist • 2026</div>
                                            <div className="text-[9px] text-stone-600 mt-0.5">
                                                Engineered resilient high-throughput banking endpoints under a 48-hour pressure sprint.
                                            </div>
                                        </div>
                                        <div>
                                            <div className="font-bold text-[10px] text-stone-900 leading-tight">
                                                VP Bank Hackathon 2026
                                            </div>
                                            <div className="text-[9px] text-stone-500 italic">Jr. Track Finalist • 2026</div>
                                            <div className="text-[9px] text-stone-600 mt-0.5">
                                                Outmaneuvered hundreds of developer squads in architectural logic.
                                            </div>
                                        </div>
                                        <div>
                                            <div className="font-bold text-[10px] text-stone-900 leading-tight">
                                                CTF 5th Place Trophy
                                            </div>
                                            <div className="text-[9px] text-stone-500 italic">Secathon VI • 2024</div>
                                            <div className="text-[9px] text-stone-600 mt-0.5">
                                                Solved complex cryptographic and server security challenges.
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* Languages */}
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-2 text-stone-900">
                                        Languages
                                    </h3>
                                    <div className="space-y-1 text-[10px] font-medium text-stone-700">
                                        <div className="flex justify-between">
                                            <span>Vietnamese</span>
                                            <span className="font-bold text-stone-400">Native</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>English</span>
                                            <span className="font-bold text-stone-400">Professional</span>
                                        </div>
                                    </div>
                                </section>
                            </div>

                            {}
                            {/* Right Side Column */}
                            <div className="w-[72%] flex flex-col gap-5">
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-3 text-stone-900">
                                        Professional Experience
                                    </h3>
                                    
                                    {/* Job 1.1: Netcompany Architect */}
                                    <div className="mb-4">
                                        <div className="flex justify-between items-baseline mb-0.5">
                                            <h4 className="font-bold text-xs text-stone-900 uppercase">
                                                Software Architect (Pulse Platform)
                                            </h4>
                                            <span className="text-[9px] font-mono bg-stone-100 px-1.5 py-0.5 rounded font-bold text-stone-600">
                                                2025 - PRESENT
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-stone-500 font-bold mb-1.5 uppercase tracking-wide">
                                            Netcompany
                                        </div>
                                        <ul className="list-disc list-outside ml-3.5 space-y-1 text-[10px] text-stone-700 leading-relaxed marker:text-stone-400">
                                            <li>
                                                Currently spearheading the design and scaling of a unified **Grid Platform** on the **Pulse Platform** to serve multiple tier-1 enterprise power utilities (Power Flow, Power Quality, and MDM modules).
                                            </li>
                                            <li>
                                                Constructed a critical time-series telemetry processing pipeline handling ingest, continuous calculation, and optimized storage, scaling to **+70,000 metrics per minute per component instance**.
                                            </li>
                                            <li>
                                                Architected downstream pipelines and integrated map-based visualization layers capable of seamlessly rendering **hundreds of thousands of live telemetry grid nodes** in real-time.
                                            </li>
                                        </ul>
                                    </div>

                                    {/* Job 1.2: Netcompany Consultant */}
                                    <div className="mb-4">
                                        <div className="flex justify-between items-baseline mb-0.5">
                                            <h4 className="font-bold text-xs text-stone-900 uppercase">
                                                Full Stack Consultant (SCOT Project)
                                            </h4>
                                            <span className="text-[9px] font-mono bg-stone-100 px-1.5 py-0.5 rounded font-bold text-stone-600">
                                                2023 - 2025
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-stone-500 font-bold mb-1.5 uppercase tracking-wide">
                                            Netcompany
                                        </div>
                                        <ul className="list-disc list-outside ml-3.5 space-y-1 text-[10px] text-stone-700 leading-relaxed marker:text-stone-400">
                                            <li>
                                                Orchestrated mission-critical supply chain tracking and logistics modules on the **SCOT Project** for Roche, ensuring near 100% uptime for complex distribution pipelines.
                                            </li>
                                            <li>
                                                Built and updated high-performance backend APIs using **.NET**, **Angular**, **TimescaleDB**, and **AWS**, resolving severe transaction processing bottlenecks.
                                            </li>
                                        </ul>
                                    </div>

                                    {/* Job 2: Hanbiro */}
                                    <div className="mb-1">
                                        <div className="flex justify-between items-baseline mb-0.5">
                                            <h4 className="font-bold text-xs text-stone-900 uppercase">
                                                Software Engineer
                                            </h4>
                                            <span className="text-[9px] font-mono bg-stone-100 px-1.5 py-0.5 rounded font-bold text-stone-600">
                                                2021 - 2023
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-stone-500 font-bold mb-1.5 uppercase tracking-wide">
                                            Hanbiro
                                        </div>
                                        <ul className="list-disc list-outside ml-3.5 space-y-1 text-[10px] text-stone-700 leading-relaxed marker:text-stone-400">
                                            <li>
                                                Spearheaded the migration of monolithic legacy modules into a robust microfrontend system, securing a **20% UI loading performance improvement** on the Hanbiro Mail service.
                                            </li>
                                            <li>
                                                Designed and integrated a key shared core **Excel Editor (built on Preact)** embedded across workspace workflows, processing heavy data sheets client-side.
                                            </li>
                                            <li>
                                                Developed highly customizable workflow modules, executing robust custom API integrations (ERP/SAP) and heavy background batch jobs (PDF, Excel, PNG rendering).
                                            </li>
                                            <li>
                                                Designed custom indexing patterns and search structures on **Elasticsearch**, slashing retrieval latency for large database records.
                                            </li>
                                        </ul>
                                    </div>
                                </section>

                                {}
                                {/* Personal/Open Projects */}
                                <section>
                                    <h3 className="font-extrabold uppercase tracking-wider text-xs border-b-2 border-stone-800 pb-1 mb-2.5 text-stone-900">
                                        Highlighted Projects
                                    </h3>
                                    
                                    <div className="mb-2.5">
                                        <div className="flex justify-between items-baseline mb-0.5">
                                            <h4 className="font-bold text-[11px] text-stone-900 uppercase">
                                                DesignerOS Portfolio Campaign
                                            </h4>
                                            <a 
                                                href="https://github.com/xWyvernPx" 
                                                target="_blank" 
                                                rel="noreferrer" 
                                                className="text-[9px] text-stone-500 hover:text-stone-900 flex items-center gap-0.5"
                                            >
                                                Source <ExternalLink size={8}/>
                                            </a>
                                        </div>
                                        <p className="text-[10px] text-stone-600 leading-relaxed">
                                            An interactive, retro-futuristic virtual desktop OS environment showcasing live developer progression. Built with React and Framer Motion, it houses a fully responsive retro terminal, a customizable theme configuration system, and real-time state logs.
                                        </p>
                                    </div>

                                    <div>
                                        <div className="flex justify-between items-baseline mb-0.5">
                                            <h4 className="font-bold text-[11px] text-stone-900 uppercase">
                                                Pharmacy Distributed Inventory System
                                            </h4>
                                            <span className="text-[9px] text-stone-500 font-mono italic">
                                                React, .NET Core, PostgreSQL
                                            </span>
                                        </div>
                                        <p className="text-[10px] text-stone-600 leading-relaxed">
                                            Designed an enterprise-ready multi-branch stock tracking architecture. Implemented live synchronization mechanisms, auto-replenishment calculation systems, and interactive admin dashboards.
                                        </p>
                                    </div>
                                </section>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="mt-auto pt-4 text-center border-t border-stone-200">
                            <p className="text-[8px] text-stone-400 font-mono uppercase tracking-wider">
                                Crafted dynamically via DesignerOS • {new Date().getFullYear()}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};