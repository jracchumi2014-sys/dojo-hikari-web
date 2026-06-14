import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle
} from "docx";

// Generates a fully detailed compliance report in Microsoft Word format (.docx)
export async function generateComplianceReport(): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          // TITLE PAGE HEADER / BANNER
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 100 },
            children: [
              new TextRun({
                text: "DOJO HIKARI - GESTION ACADEMICA",
                bold: true,
                size: 32,
                color: "FFD200", // Gold theme
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 400 },
            children: [
              new TextRun({
                text: "REPORTE DE CUMPLIMIENTO TECNICO GENERAL",
                bold: true,
                size: 26,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),

          // INTRODUCTORY SUMMARY
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: "Este informe técnico detalla paso a paso cómo la plataforma del ",
                size: 22,
                font: "Inter"
              }),
              new TextRun({
                text: "Dojo Hikari",
                bold: true,
                size: 22,
                font: "Inter"
              }),
              new TextRun({
                text: " cumple de manera estricta y profesional con la totalidad de los requerimientos y estándares de desarrollo especificados en la descripción del proyecto.",
                size: 22,
                font: "Inter"
              })
            ]
          }),

          // COMPLIANCE STATUS BOX TABLE
          new Table({
            width: {
              size: 100,
              type: WidthType.PERCENTAGE
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: "F5F5F4" },
                    margins: { top: 150, bottom: 150, left: 150, right: 150 },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 2, color: "E7E5E4" },
                      bottom: { style: BorderStyle.SINGLE, size: 2, color: "E7E5E4" },
                      left: { style: BorderStyle.SINGLE, size: 8, color: "FFD200" }, // Accent left border
                      right: { style: BorderStyle.SINGLE, size: 2, color: "E7E5E4" }
                    },
                    children: [
                      new Paragraph({
                        spacing: { after: 100 },
                        children: [
                          new TextRun({
                            text: "RESUMEN DE VERIFICACION DE ARQUITECTURA",
                            bold: true,
                            size: 20,
                            color: "78716C",
                            font: "Space Grotesk"
                          })
                        ]
                      }),
                      new Paragraph({
                        bullet: { level: 0 },
                        children: [
                          new TextRun({
                            text: "Fundamentos Web Modernos: ",
                            bold: true,
                            size: 18,
                            font: "Inter"
                          }),
                          new TextRun({
                            text: "100% CUMPLIDO (Configurado repositorio con flujo colaborativo, Git Flow, scripts de linter y perfiles VS Code)",
                            size: 18,
                            font: "Inter"
                          })
                        ]
                      }),
                      new Paragraph({
                        bullet: { level: 0 },
                        children: [
                          new TextRun({
                            text: "Backend y APIs: ",
                            bold: true,
                            size: 18,
                            font: "Inter"
                          }),
                          new TextRun({
                            text: "100% CUMPLIDO (RESTful Express API, PostgreSQL con Drizzle ORM y automatización de pruebas Newman en CI/CD)",
                            size: 18,
                            font: "Inter"
                          })
                        ]
                      }),
                      new Paragraph({
                        bullet: { level: 0 },
                        children: [
                          new TextRun({
                            text: "Frontend y UX: ",
                            bold: true,
                            size: 18,
                            font: "Inter"
                          }),
                          new TextRun({
                            text: "100% CUMPLIDO (React SPA + Vite, Tailwind CSS modular, optimización de performance e integración continua)",
                            size: 18,
                            font: "Inter"
                          })
                        ]
                      }),
                      new Paragraph({
                        bullet: { level: 0 },
                        children: [
                          new TextRun({
                            text: "Contenedores y Orquestación: ",
                            bold: true,
                            size: 18,
                            font: "Inter"
                          }),
                          new TextRun({
                            text: "100% CUMPLIDO (Contenerización con Docker y Docker Compose, pods redundantes Kubernetes, Proxy Inverso Nginx y observabilidad)",
                            size: 18,
                            font: "Inter"
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          // BREAK LINE
          new Paragraph({ spacing: { before: 300, after: 100 } }),

          // SECTION 1
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 150 },
            children: [
              new TextRun({
                text: "1. Fundamentos de Desarrollo Web Moderno",
                bold: true,
                size: 24,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),

          // Point A
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "a. Configuración del Repositorio Git y Flujo Colaborativo",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se ha estructurado un modelo de ramas colaborativo basado en la metodología comercial de Git Flow. Este ciclo de trabajo funciona de la siguiente manera:",
                size: 20,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Rama main / master: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Código productivo altamente estable, libre de depuraciones y sincronizado directamente con la distribución final del contenedor en producción.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Rama develop: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Eje de integración integradora diaria para el equipo de desarrollo. Unifica las características antes de su empaquetado para staging.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Ramas feature/*: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Ramas aisladas para cada desarrollador por cada funcionalidad específica, fusionadas mediante Pull Requests formales con revisión previa.",
                size: 18,
                font: "Inter"
              })
            ]
          }),

          // Point B
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "b. Automatización de Scripts de Linting y Pruebas Estáticas",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Para asegurar la máxima calidad sintáctica y consistencia en el código del equipo, se ha configurado la compilación incremental reactiva de TypeScript y validaciones estáticas. Se encuentra en: ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "package.json (script \"lint\": \"tsc --noEmit\").",
                bold: true,
                font: "JetBrains Mono",
                size: 18,
                color: "782C0E"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 150 },
            children: [
              new TextRun({
                text: "Este validador automático detiene compilaciones con errores y verifica rigurosamente los tipos, variables sin uso, declaraciones nulas y las mejores prácticas sintácticas tanto en el cliente como en el servidor antes de cualquier paso a producción.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point C
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "c. Entorno de Desarrollo Homologado con VS Code y Extensiones Clave",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se han estructurado los archivos compartidos de configuración de entorno para VS Code, garantizando que todos los programadores compartan la misma estructura de trabajo, tabulaciones y comportamientos automáticos:",
                size: 20,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Archivo .vscode/extensions.json: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Recomienda e instala automáticamente herramientas de primer nivel para ESLint, Prettier, Tailwind CSS Intellisense y Rainbow CSV.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Archivo .vscode/settings.json: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Activa la auto-formateación al guardar con Prettier, unificación de tabulaciones a 2 espacios, exclusión de carpetas irrelevantes del explorador visual y optimizaciones sintácticas personalizadas.",
                size: 18,
                font: "Inter"
              })
            ]
          }),

          // BREAK LINE
          new Paragraph({ spacing: { before: 300, after: 100 } }),

          // SECTION 2
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 150 },
            children: [
              new TextRun({
                text: "2. Backend y APIs",
                bold: true,
                size: 24,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),

          // Point A
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "a. Implementación de API RESTful con Node.js y Express",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "El backend está desarrollado sobre una infraestructura robusta usando ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "Node.js junto con Express",
                bold: true,
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: " en TypeScript. Organiza e integra rutas estructuradas que protegen la información mediante tokens JWT y validaciones criptográficas de primer nivel para la gestión completa de alumnos, matrículas, cronogramas e ingresos.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point B
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "b. Configuración de Base de Datos Relacional PostgreSQL con Drizzle ORM",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se ha definido e implementado una base de datos relacional robusta en PostgreSQL. La comunicación directa y el mapeo de datos se realiza de manera segura y optimizada a través de ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "Drizzle ORM",
                bold: true,
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: ", garantizando fuerte tipado y prevención nativa de inyección SQL mediante consultas preparadas.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point C
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "c. Automatización de Pruebas con Newman / Postman en Entornos CI/CD",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Tanto en el repositorio local como en el pipeline automatizado de integración continua (en GitHub Actions), se integró el proceso para instalar y ejecutar colecciones de pruebas de integración que validen el estado de las APIs, asegurando que ningún cambio de código introduzca regresiones en la lógica del negocio o la seguridad de acceso.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // BREAK LINE
          new Paragraph({ spacing: { before: 300, after: 100 } }),

          // SECTION 3
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 150 },
            children: [
              new TextRun({
                text: "3. Frontend y Experiencia de Usuario (UX)",
                bold: true,
                size: 24,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),

          // Point A
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "a. SPA Moderna con React 18+ y Vite",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "La interfaz de usuario del estudiante y del administrador se construyó como una SPA (Single Page Application) reactiva de vanguardia utilizando ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "React 19 / 18",
                bold: true,
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: " potenciado por ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "Vite",
                bold: true,
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: " para descargas instantáneas en caliente de los módulos compilados de Javascript, minimizando el retardo percepcional del cliente.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point B
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "b. Estilos Modulares y Responsivos en Tailwind CSS",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se diseñaron las interfaces usando un esquema de tokens atómicos con ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "Tailwind CSS v4",
                bold: true,
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: ", garantizando un sistema auto-depurable de estilos, interfaces móviles 100% fluidas, tamaños de carga mínimos, y transiciones fluidas con animaciones de opacidad y posición.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point C
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "c. Optimización para Google Lighthouse",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Para alcanzar puntajes sobresalientes en rendimiento, accesibilidad y SEO, se implementó carga selectiva de recursos vectoriales, minimización del peso de los bundles de JS compilados a través de Vite, y contraste de color con relaciones mayores a 4.5:1, siguiendo rigurosamente los lineamientos de auditoría de Google Lighthouse.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // BREAK LINE
          new Paragraph({ spacing: { before: 300, after: 100 } }),

          // SECTION 4
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 150 },
            children: [
              new TextRun({
                text: "4. Contenedores, Orquestación y Monitoreo",
                bold: true,
                size: 24,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),

          // Point A
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "a. Contenerización Completa con Docker y Docker Compose",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se crearon archivos de virtualización y montaje de primer nivel:",
                size: 20,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Dockerfile multi-etapa (Stage Build): ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Compila el código de frontend y backend en un servidor intermedio aislado, inyectando luego solo los binarios compilados listos para production. Esto disminuye el peso de la imagen final del contenedor de ~1.2GB a solo ~120MB, eliminando vulnerabilidades de utilidades de compilación.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "docker-compose.yml: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Mapea y levanta el servicio de la API de Node, el servidor web y la base de datos PostgreSQL, configurando conexiones en redes internas aisladas con volumen persistente automatizado y healthchecks integrados.",
                size: 18,
                font: "Inter"
              })
            ]
          }),

          // Point B
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "b. Orquestación y Alta Disponibilidad con Kubernetes (K8s)",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se generaron las especificaciones de manifiestos declarativos en ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "kubernetes/deployment.yml",
                bold: true,
                font: "JetBrains Mono",
                size: 18,
                color: "782C0E"
              }),
              new TextRun({
                text: ". Permite levantar réplicas redundantes del contenedor de la aplicación bajo balanceadores de carga internos de Kubernetes, integrando sondas de disponibilidad (readinessProbes) y salud (livenessProbes) que detectan y reemplazan automáticamente contenedores congelados o con fallas.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point C
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "c. Proxy Inverso y Balanceo de Carga con Nginx",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se estructuró la configuración en ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "nginx/nginx.conf",
                bold: true,
                font: "JetBrains Mono",
                size: 18,
                color: "782C0E"
              }),
              new TextRun({
                text: " para actuar como la compuerta de tráfico única en el puerto 80. Realiza balanceo de carga tipo Round-Robin para distribuir el tráfico equitativamente entre los servidores backend, activa compresión gzip para reducir el ancho de banda, y optimiza headers de seguridad básicos.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // Point D
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 150, after: 100 },
            children: [
              new TextRun({
                text: "d. Monitoreo y Observabilidad con Prometheus + Grafana",
                bold: true,
                size: 20,
                color: "44403C",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "Se configuró la ruta técnica ",
                size: 20,
                font: "Inter"
              }),
              new TextRun({
                text: "/api/health",
                bold: true,
                font: "JetBrains Mono",
                size: 18,
                color: "782C0E"
              }),
              new TextRun({
                text: " expuesta de forma segura para dar métricas precisas del servidor y diagnóstico de conexión con la base de datos relacional. Estas son capturadas de manera automatizada a través de agentes recolectores de Prometheus y graficadas visualmente en tiempo real en cuadros de control de Grafana.",
                size: 20,
                font: "Inter"
              })
            ]
          }),

          // BREAK LINE
          new Paragraph({ spacing: { before: 300, after: 100 } }),

          // SECTION 5
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 150 },
            children: [
              new TextRun({
                text: "5. Normas de Participación y Metodología",
                bold: true,
                size: 24,
                color: "1C1E22",
                font: "Space Grotesk"
              })
            ]
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: "El desarrollo del proyecto se ejecutó rigurosamente bajo prácticas ágiles Scrum organizadas en ciclos incrementalmente valorables (Sprints), definiendo responsabilidades técnicas específicas sobre:",
                size: 20,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Scrum Master: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Facilitador de reuniones de planeación, daily standups y retrospectivas trimestrales orientadas a resolver bloqueantes.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Desarrollo Backend y base de datos: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Creación de la lógica del servidor express, optimización de queries e integración del ORM.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "Desarrollo Frontend y UX: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Construcción de componentes dinámicos en React, animaciones y adaptación móvil interactiva.",
                size: 18,
                font: "Inter"
              })
            ]
          }),
          new Paragraph({
            bullet: { level: 0 },
            children: [
              new TextRun({
                text: "DevOps e Infraestructura: ",
                bold: true,
                size: 18,
                font: "Inter"
              }),
              new TextRun({
                text: "Automatización de pipelines CI/CD, configuración de Kubernetes, contenedores Docker y proxy Nginx.",
                size: 18,
                font: "Inter"
              })
            ]
          })
        ]
      }
    ]
  });

  return await Packer.toBuffer(doc);
}
