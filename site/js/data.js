// ─────────────────────────────────────────────────────────────
//  data.js — the single source of truth for the whole site.
//  Edit CONFIG to change contact details; everything else renders from here.
// ─────────────────────────────────────────────────────────────

export const CONFIG = Object.freeze({
  name: 'Eric Whatley',
  location: 'Huntsville, AL',
  // Stored reversed so naive scrapers grepping for "@" get nothing useful.
  // Set to your real address reversed, e.g. [...'me@example.com'].reverse().join('')
  emailReversed: 'moc.liamg@yeltahw.cire.rehpotsirhc',
  linkedin: 'https://www.linkedin.com/in/eric-whatley-738abab0/',
  github: 'https://github.com/ericwhatley92', // hidden when empty
  careerStart: '2016-02-01',
  resume: '/assets/Eric-Whatley-Resume.pdf',
  // Public site, so the clearance level stays off it. OPSEC, not modesty.
  clearanceNote: 'Active security clearance. This is a public site, so I leave the level off for OPSEC. Email me and I’ll share specifics.',
});

export const ROLES_ROTATOR = [
  'Deputy Technical Division Manager',
  'Cybersecurity engineer & team lead',
  'CISSP · CISM · Security+ · PSM I',
  'turns compliance into Ansible playbooks',
  'local-LLM tinkerer (Ollama, RAG)',
  'recovering Scrum Master',
  'writes the POA&M before you ask',
];

export const CERTS = ['CISSP', 'CISM', 'CompTIA Security+ CE', 'Professional Scrum Master I'];
export const CERTS_FULL = [
  { name: 'CISSP', full: 'Certified Information Systems Security Professional', issuer: 'ISC2' },
  { name: 'CISM', full: 'Certified Information Security Manager', issuer: 'ISACA' },
  { name: 'Security+ CE', full: 'CompTIA Security+ (Continuing Education)', issuer: 'CompTIA' },
  { name: 'PSM I', full: 'Professional Scrum Master I', issuer: 'Scrum.org' },
];

// Professional view: the resume's skills section, regrouped for a leadership audience.
export const COMPETENCIES = [
  { area: 'Security & compliance', items: 'RMF (NIST 800-37/53), NIST 800-171, CMMC, FedRAMP, SOC 2, ISO 27001/27002, vulnerability management, Nessus, SCAP, STIG, Orca, CloudAware, Acunetix' },
  { area: 'AI & LLMs', items: 'Local LLMs with Ollama, retrieval-augmented generation (RAG), prompt engineering, Claude, Codex, Copilot' },
  { area: 'Cloud & infrastructure', items: 'AWS, Microsoft Azure, Docker, Kubernetes, VMware vSphere/ESXi, Windows Server, RHEL, Ubuntu, Alma' },
  { area: 'DevOps & CI/CD', items: 'Jenkins, Bamboo, Git, GitLab, Nexus, Terraform, Chef, Ansible, SonarQube' },
  { area: 'Engineering management', items: 'Team leadership, Agile Scrum, SAFe, Jira, Confluence, Microsoft Project, configuration management, requirements engineering' },
  { area: 'Software development', items: 'C#, VB.NET, Python, PowerShell, JavaScript, TypeScript, SQL, Java, C++, Ruby; ASP.NET, Angular, React, Node.js' },
  { area: 'Administration & networking', items: 'Active Directory, Group Policy, DNS, DHCP, WSUS, firewalls' },
];

export const EDUCATION = [
  { degree: 'M.S., Software Engineering', school: 'University of Alabama in Huntsville', year: 2019,
    note: 'Cybersecurity & Project Management concentrations · Graduate Fellowship' },
  { degree: 'B.S., Computer Science', school: 'Jacksonville State University', year: 2015,
    note: 'Mathematics minor · Information Assurance concentration' },
];

// tags: sec | eng | lead | cloud
export const EXPERIENCE = [
  {
    company: 'Radiance Technologies', branch: 'radiance',
    title: 'Deputy Technical Division Manager',
    game: { id: 'vex', title: 'Trust but VEX', icon: '🧾' },
    start: '2026-08', end: null, tags: ['lead', 'sec', 'eng'],
    summary: 'Leading cybersecurity engineering while building AI-assisted security automation.',
    highlights: [
      'Manage engineering personnel, task assignments and resource allocation, aligning team execution with customer deliverables, program objectives and long-term strategic goals.',
      'Provide technical direction and oversight of cybersecurity engineering, container security, vulnerability management, system hardening and compliance automation.',
      'Architect cybersecurity automation and integrate security tooling into software release pipelines to improve remediation, compliance and deployment readiness.',
      'Develop AI-assisted solutions using local LLMs, Ollama and RAG to automate vulnerability analysis, VEX annotations, POA&M generation and security documentation.',
    ],
    projects: [
      { name: 'AI-assisted vulnerability analysis & VEX', did: 'Built local-LLM workflows that draft vulnerability analysis, VEX annotations, POA&Ms and security documentation.', tech: ['Ollama', 'Local LLMs', 'RAG', 'VEX', 'POA&M'] },
      { name: 'Security shifted left into releases', did: 'Wired security tooling into release management, drove daily annotation, and built gap reporting so engineering sees findings early.', tech: ['CI/CD', 'Release mgmt', 'Gap reporting'] },
      { name: 'Team & technical oversight', did: 'Assign and prioritize work, mentor and cross-train engineers, and direct container security, hardening and compliance automation.', tech: ['Container security', 'Docker', 'Kubernetes', 'Hardening'] },
    ],
  },
  {
    company: 'Radiance Technologies', branch: 'radiance',
    title: 'Cyber Security Engineer / Cyber Lead',
    game: { id: 'playbook', title: 'Idempotent', icon: '📜' },
    start: '2025-09', end: '2026-08', tags: ['sec', 'lead', 'eng'],
    summary: 'Took over CMMC, STIG, auditing and vulnerability programs — then the team.',
    highlights: [
      'Engineered CMMC and NIST 800-171 compliance solutions, including control gap assessments, implementation planning and SSP development.',
      'Developed Ansible automation for SCAP scanning, STIG remediation, Linux hardening and standardized security configurations.',
      'Designed centralized security auditing using Graylog and automated vulnerability management, POA&M generation and security assessments supporting RMF accreditation and software releases.',
    ],
    projects: [
      { name: 'CMMC readiness & SSP', did: 'Assessed control gaps, wrote the implementation plan and System Security Plan, and coordinated with enterprise IT and cyber.', tech: ['CMMC', 'NIST SP 800-171', 'SSP'] },
      { name: 'Linux compliance automation', did: 'Ansible automation for SCAP scans, STIG remediation and standardized hardening, plus exception handling for accreditation.', tech: ['Ansible', 'Linux', 'SCAP', 'STIG', 'RMF'] },
      { name: 'Centralized auditing & change control', did: 'Designed centralized log collection with recurring audit reviews; refined CCB procedures and role-based responsibilities.', tech: ['Graylog', 'CCB'] },
      { name: 'Vulnerability annotation & POA&M automation', did: 'Redesigned reporting and annotation workflows and introduced AI-assisted annotations for customer releases.', tech: ['AI-assisted analysis', 'POA&M'] },
      { name: 'Static analysis in assessments', did: 'Integrated code analysis into the security assessment workflow.', tech: ['SonarQube'] },
    ],
  },
  {
    company: 'Forcepoint', branch: 'forcepoint',
    title: 'Security Development Engineer',
    game: { id: 'drift', title: 'Drift', icon: '🌊' },
    start: '2023-04', end: '2025-09', tags: ['cloud', 'sec', 'eng'],
    summary: 'DevSecOps across multiple AWS environments for a security product company.',
    highlights: [
      'Engineered Jenkins CI/CD pipelines and Terraform infrastructure-as-code, including automated infrastructure drift detection across AWS environments.',
      'Automated infrastructure provisioning, configuration management and patching using Python, Bash, Chef and AWS Systems Manager.',
      'Administered AWS cloud infrastructure, including networking, load balancing, Auto Scaling, RDS, API Gateway, Config and ECR.',
      'Conducted vulnerability assessments, penetration test remediation and security scanning using CloudAware, Orca Security, Xray and Acunetix.',
      'Supported FedRAMP, SOC 2 and ISO 27001/27002 audits, incident response, disaster recovery exercises and operational procedure development.',
    ],
    projects: [
      { name: 'Build & deployment pipelines', did: 'Managed and improved Jenkins jobs, added Terraform drift detection and static analysis to CI/CD.', tech: ['Jenkins', 'Terraform', 'SonarQube'] },
      { name: 'AWS provisioning & patching', did: 'Infrastructure as code plus automated node updates, patching and config across AWS environments.', tech: ['Terraform', 'Chef', 'Bash', 'Python', 'SSM', 'Patch Manager', 'AWS Config'] },
      { name: 'AWS networking & platform ops', did: 'Load balancers, routing, connectivity and security controls; worked with RDS, API Gateway, Auto Scaling and ECR.', tech: ['ELB', 'Auto Scaling', 'RDS', 'API Gateway', 'ECR'] },
      { name: 'Vulnerability management', did: 'Ran scans, assessed cloud findings against baselines, and remediated pentest results.', tech: ['CloudAware', 'Orca', 'Xray', 'Acunetix'] },
      { name: 'Audit evidence', did: 'Prepared evidence and implemented remediations for multiple compliance programs.', tech: ['FedRAMP', 'SOC 2', 'ISO 27001/27002'] },
      { name: 'Operational readiness', did: 'Wrote the on-call & monitoring guide; joined IR and DR tabletop exercises.', tech: ['On-call', 'IR/DR'] },
    ],
  },
  {
    company: 'Radiance Technologies', branch: 'radiance',
    title: 'Information System Security Officer / Alternate ISSM',
    game: { id: 'audit', title: 'Audit Week', icon: '🔎' },
    start: '2021-11', end: '2023-04', tags: ['sec', 'lead'],
    summary: 'RMF lifecycle owner for Collateral and SAP systems.',
    proTitle: 'Information System Security Officer (ISSO)',
    highlights: [
      'Served as alternate ISSM and managed cybersecurity compliance and RMF accreditation for Collateral and SAP systems under NIST 800-37/53, NISPOM, DoDM 5205.07 and JSIG.',
      'Developed and submitted ATO packages through eMASS and SAP authorization processes, including SSPs, POA&Ms, RARs and SCTMs.',
      'Conducted security audits, SIEM analysis, vulnerability assessments, security impact analyses and remediation coordination.',
      'Automated security auditing and system configuration, maintained hardened Windows and Linux golden images, and standardized compliance procedures.',
    ],
    projects: [
      { name: 'Collateral & SAP authorization', did: 'Built and submitted authorization packages; maintained SSPs, POA&Ms, RARs and SCTMs; ran self-assessments.', tech: ['eMASS', 'RMF', 'NIST 800-37/53', 'NISPOM', 'JSIG'] },
      { name: 'Continuous monitoring', did: 'Weekly log and SIEM reviews; scripts to automate auditing and Security Relevant Object configuration.', tech: ['EventLog Analyzer', 'Scripting'] },
      { name: 'Golden images & hardening', did: 'Maintained hardened Windows, Ubuntu and RHEL images; SCAP-driven STIG checklists.', tech: ['Windows', 'Ubuntu', 'RHEL', 'SCC', 'STIG Viewer'] },
      { name: 'Procedures & adoption', did: 'Wrote the OS Management Plan and recurring checklists; led adoption of Atlassian tooling.', tech: ['Atlassian', 'Checklists', 'SIA'] },
    ],
  },
  {
    company: 'Northrop Grumman', branch: 'northrop',
    title: 'Principal Software Engineer / Scrum Master',
    game: { id: 'resolve', title: 'Dependency Hell', icon: '🕸️' },
    start: '2021-04', end: '2021-11', tags: ['eng', 'lead'],
    summary: 'Core shared software and multi-team Agile delivery.',
    proTitle: 'Principal Software Engineer',
    highlights: [
      'Served as Scrum Master for multiple engineering teams, leading sprint execution and improving development processes through SAFe and Atlassian tools.',
      'Coordinated systems and software engineering to translate system requirements into software designs and implementations.',
      'Designed and developed core software components supporting multiple engineering teams.',
      'Established software dependency management processes aligned with OWASP security guidance.',
    ],
    projects: [
      { name: 'Shared software components', did: 'Designed core software used by multiple teams and demoed progress to customers.', tech: ['Architecture', 'Requirements'] },
      { name: 'Dependency management & quality', did: 'Created an OWASP-aligned dependency process; supported unit tests and static analysis.', tech: ['OWASP', 'SonarQube', 'Unit testing'] },
      { name: 'Versioning', did: 'Redefined the versioning scheme and automated it.', tech: ['Automation'] },
      { name: 'Scrum for multiple teams', did: 'Ran planning, standups and retros; set up working sessions between software and systems engineering.', tech: ['Scrum', 'SAFe', 'Jira'] },
    ],
  },
  {
    company: 'Radiance Technologies', branch: 'radiance',
    title: 'Cyber Software Engineer',
    game: { id: 'ccb', title: 'Change Board', icon: '🗳️' },
    start: '2019-07', end: '2021-03', tags: ['sec', 'eng', 'lead'],
    summary: 'Scrum Master, Cyber Lead, CM Lead and Test Lead — at the same time.',
    highlights: [
      'Led multidisciplinary engineering as Scrum Master, Cybersecurity Lead, Configuration Management Lead and Testing Lead.',
      'Served on the Software Development Steering Committee, implementing Agile Scrum, Atlassian tools and engineering process improvements.',
      'Managed engineering change proposals, configuration management, technical schedules, customer cybersecurity reporting and ERB/CCB presentations.',
      'Led RMF accreditation, vulnerability management, STIG implementation and security compliance for laboratory and deployed systems.',
    ],
    projects: [
      { name: 'Hardening & ATO', did: 'Mapped requirements to STIG rules (including embedded real-time Linux), assessed, patched and hardened lab and fielded systems.', tech: ['Nessus', 'STIG', 'RMF', 'RT Linux'] },
      { name: 'Infrastructure administration', did: 'Ran identity, network services, GPOs, firewalls and VMs.', tech: ['Windows Server', 'AD', 'GPO', 'DNS/DHCP', 'vSphere', 'Hyper-V'] },
      { name: 'Patching & recovery', did: 'Quarterly patching, AV definitions, and backup/recovery for physical and virtual machines.', tech: ['WSUS', 'McAfee ePO', 'Veeam', 'Macrium'] },
      { name: 'Release automation', did: 'Automated versioning, release bundles, installers, and SVD document generation across networked systems.', tech: ['Bamboo', 'WiX', 'PowerShell'] },
      { name: 'Schedules & change governance', did: 'Maintained IMS, wrote ECPs/ECRs, briefed ERB/CCB and weekly customer IPTs.', tech: ['MS Project', 'ERB/CCB', 'IPT'] },
    ],
  },
  {
    company: 'SAIC', branch: 'saic',
    title: 'Software Engineer',
    game: { id: 'usability', title: 'Usability Review', icon: '🧭' },
    start: '2018-01', end: '2019-07', tags: ['eng'],
    summary: 'Desktop apps and a full UX redesign for the JROTC education platform.',
    highlights: [
      'Designed and developed reporting and question-editing applications, from software and database requirements through architecture and implementation.',
      'Designed UX wireframes and a phased roadmap for a full redesign of the JROTC Education Software system.',
      'Ran customer demonstrations, supported test planning, and trained multiple classrooms of 25+ instructors.',
    ],
    projects: [
      { name: 'JROTC Report Manager', did: 'Gathered requirements and built the reporting app with established design patterns.', tech: ['C#', 'WPF', 'XAML', 'DevExpress'] },
      { name: 'JROTC Question Editing', did: 'Built a separate question-editing application.', tech: ['C#', 'WPF', 'DevExpress'] },
      { name: 'Platform redesign', did: 'Wireframes, phased roadmap and customer prototype demos.', tech: ['MockFlow', 'UX'] },
      { name: 'Build & release automation', did: 'Automated builds and versioning; organized delivery with Jira.', tech: ['P4Python', 'Perforce', 'MSBuild', 'Jira'] },
      { name: 'Training & support', did: 'Debugged DAL/MySQL issues and trained classrooms of 25+ JROTC instructors.', tech: ['MySQL', 'osTicket'] },
    ],
  },
  {
    company: 'PALCO', branch: 'palco',
    title: 'Software Developer / Engineer',
    game: { id: 'cycle', title: 'Cycle Count', icon: '📦' },
    start: '2016-02', end: '2018-01', tags: ['eng'],
    summary: 'First job: shipping internal tools people actually used every day.',
    proTitle: 'Software Engineer',
    highlights: [
      'Designed and developed enterprise applications for employee time management, inventory cycle counting, and ISO-compliant knowledge and document management.',
      'Built automated image capture and cloud integration software interfacing with Canon cameras and Microsoft Azure.',
    ],
    projects: [
      { name: 'Employee time management', did: 'Tool for supervisors to enter and track employee time.', tech: ['VB.NET', 'SQL Server'] },
      { name: 'ISO knowledge base', did: 'Knowledge base and document system supporting ISO compliance.', tech: ['VB.NET', 'DevExpress'] },
      { name: 'Camera → cloud', did: 'Software that drove Canon cameras and auto-uploaded captures to Azure.', tech: ['Canon SDK', 'Azure'] },
      { name: 'Inventory cycle counts', did: 'App for employees to perform inventory cycle counts.', tech: ['VB.NET', 'SQL'] },
      { name: 'Delivery & support', did: 'Built, tested, deployed, documented and trained users.', tech: ['VB6', 'ClickOnce', 'SVN'] },
    ],
  },
];

// Ports are real defaults where possible. 11434 really is Ollama's port.
export const SKILL_PORTS = [
  { port: '22/tcp',    service: 'ssh',        label: 'Linux & hardening',    items: ['RHEL 7/8', 'Ubuntu', 'Kali', 'STIG', 'SCAP', 'Golden images'] },
  { port: '443/tcp',   service: 'https',      label: 'Compliance & risk',    items: ['DoD RMF', 'NIST 800-37/53/171', 'CMMC', 'FedRAMP', 'SOC 2', 'ISO 27001/27002', 'eMASS', 'JSIG'] },
  { port: '8834/tcp',  service: 'nessus',     label: 'Vuln management',      items: ['Nessus', 'Orca', 'CloudAware', 'Xray', 'Acunetix', 'VEX', 'POA&M'] },
  { port: '11434/tcp', service: 'ollama',     label: 'AI & LLMs',            items: ['Ollama', 'RAG', 'Prompt engineering', 'Claude', 'Codex', 'Copilot'] },
  { port: '6443/tcp',  service: 'kube-api',   label: 'Cloud & containers',   items: ['AWS', 'Terraform', 'Docker', 'Kubernetes', 'Azure', 'Lambda', 'S3', 'RDS', 'ECR'] },
  { port: '8080/tcp',  service: 'jenkins',    label: 'DevOps & CI/CD',       items: ['Jenkins', 'Ansible', 'Chef', 'Bamboo', 'GitLab', 'Nexus', 'Git', 'Perforce'] },
  { port: '9000/tcp',  service: 'sonarqube',  label: 'Code quality',         items: ['SonarQube', 'Unit testing', 'OWASP dependency mgmt'] },
  { port: '3000/tcp',  service: 'node',       label: 'Languages & frameworks', items: ['Python', 'C#', 'PowerShell', 'TypeScript', 'JavaScript', 'VB.NET', 'Java', 'C++', 'Ruby', 'Lua', 'SQL', 'React', 'Angular', '.NET'] },
  { port: '5985/tcp',  service: 'winrm',      label: 'Windows & infra',      items: ['Active Directory', 'Group Policy', 'WSUS', 'DNS/DHCP', 'vSphere/ESXi', 'Hyper-V', 'Veeam'] },
  { port: '8443/tcp',  service: 'scrum',      label: 'Leadership & delivery', items: ['Team leadership', 'Mentoring', 'Scrum/SAFe', 'Jira/Confluence', 'Change control', 'Customer briefings'] },
];

export const RECOMMENDATION = {
  author: 'Derek Singh',
  role: 'Division Manager, Platform Security & Infrastructure · Radiance Technologies',
  quotes: [
    'One of Eric’s greatest strengths is his ability to turn broad requirements into well-defined and executable processes.',
    'He was just as capable as a leader as he was technically.',
    'Eric has a talent for explaining complex requirements in a way that others can understand and act upon.',
    'I recommend him without hesitation and would gladly work with him again in the future.',
  ],
};
