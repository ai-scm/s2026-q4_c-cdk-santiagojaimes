# Práctica AWS CDK (TypeScript)

Este repositorio contiene la solución del ejercicio práctico de **AWS CDK con
TypeScript** para el semillero, el lenguaje que se usa en blend-col.

El ejercicio tiene dos partes:

1. Seguir el tutorial oficial [Create your first AWS CDK app](https://docs.aws.amazon.com/cdk/v2/guide/hello-world.html), que crea una función Lambda.
2. Modificar el proyecto para que CDK cree un bucket S3 y suba automáticamente un archivo de texto con el contenido `hola mundo`.

La explicación de cada concepto y de cómo funciona por dentro está en
[docs/EXPLICACION.md](docs/EXPLICACION.md).

---

## 1. ¿Qué se construyó?

Toda la infraestructura está definida en código, en `lib/hello-cdk-stack.ts`:

1. **AWS Lambda**: una función en Node.js 24 con código en línea que responde `"Hello CDK!"`. Tiene una **Function URL** pública, sin autenticación, para invocarla con `curl`. Es el resultado final del tutorial, incluyendo el paso 11, que cambia el mensaje de `Hello World!` a `Hello CDK!`.
2. **Amazon S3**: un bucket privado (acceso público bloqueado), cifrado y que solo acepta HTTPS. Se configuró con `RemovalPolicy.DESTROY` y `autoDeleteObjects: true` para que `cdk destroy` lo elimine aunque tenga archivos.
3. **Carga automática del archivo**: con el módulo `aws-s3-deployment` (`BucketDeployment` + `Source.data`) se sube `hola.txt` con el contenido `hola mundo` en cada despliegue, sin pasos manuales.
4. **Salidas del stack**: al desplegar se imprimen la URL de la Lambda, el nombre del bucket y la ruta `s3://` del archivo.

| Recurso | ID en CDK | Tipo en CloudFormation |
|---|---|---|
| Función Lambda | `HelloWorldFunction` | `AWS::Lambda::Function` |
| URL de la función | (creada con `addFunctionUrl`) | `AWS::Lambda::Url` |
| Bucket | `SemilleroBucket` | `AWS::S3::Bucket` |
| Carga de `hola.txt` | `DeployHolaMundo` | `Custom::CDKBucketDeployment` |

### Cambios respecto al tutorial

| Tutorial | Este proyecto | Motivo |
|---|---|---|
| `Runtime.NODEJS_20_X` | `Runtime.NODEJS_24_X` | Node.js 20 está obsoleto en Lambda desde el 30 de abril de 2026. El tutorial admite cualquier runtime de Node.js soportado. |
| Cuenta y región escritas a mano en `bin/hello-cdk.ts` | `CDK_DEFAULT_ACCOUNT` y `CDK_DEFAULT_REGION` | Se toman del perfil de AWS CLI, así el ID de la cuenta no queda en el repositorio. |
| Stack `HelloCdkStack` | Stack `HelloCdkStack-santiagojaimes` en CloudFormation | Evita chocar con los stacks de otros integrantes que despliegan el mismo tutorial en la misma cuenta. |
| Test de ejemplo vacío | 7 pruebas con `aws-cdk-lib/assertions` | Verifican la plantilla sin necesidad de desplegar. |

---

## 2. Estructura del proyecto

```text
.
├── bin/
│   └── hello-cdk.ts          # Punto de entrada: crea la App y el stack
├── lib/
│   └── hello-cdk-stack.ts    # Definición de la infraestructura (Lambda + S3)
├── test/
│   └── hello-cdk.test.ts     # Pruebas de la plantilla con Jest
├── docs/
│   └── EXPLICACION.md        # Conceptos de CDK y cómo funciona el proyecto
├── cdk.json                  # Indica a la CLI de CDK cómo ejecutar la app
├── package.json              # Dependencias (aws-cdk-lib, CLI de CDK, Jest)
├── package-lock.json
├── tsconfig.json
└── jest.config.js
```

---

## 3. Requisitos previos

- Linux con **Node.js 22 o superior** y **npm** (`node --version`).
- **AWS CLI v2** con un perfil SSO configurado (en este caso `semillero`).
- Permisos en la cuenta para crear Lambda, S3, IAM y stacks de CloudFormation.

No hace falta instalar la CLI de CDK de forma global: viene como dependencia
del proyecto y se usa con `npx cdk`.

---

## 4. Comandos

### A. Preparación del entorno local

```bash
# Al clonar el repositorio: instalar dependencias
npm install

# Verificar la versión de la CLI de CDK
npx cdk --version
```

### B. Compilación, pruebas y síntesis (no requieren AWS)

```bash
# Revisar tipos de TypeScript
npm run build

# Ejecutar las pruebas de la plantilla
npm test

# Listar los stacks de la app
npx cdk list

# Generar la plantilla de CloudFormation (queda en cdk.out/)
npx cdk synth
```

### C. Autenticación en AWS y bootstrapping

```bash
# Iniciar sesión con el perfil SSO
aws sso login --profile semillero
export AWS_PROFILE=semillero
export AWS_REGION=us-east-1

# Confirmar la cuenta y la región
aws sts get-caller-identity --query "Account" --output text
aws configure get region

# Preparar la cuenta para CDK. Se hace una sola vez por cuenta y región;
# si el equipo ya lo hizo, el comando termina sin cambios.
npx cdk bootstrap
```

### D. Despliegue

```bash
# Ver qué se va a crear
npx cdk diff

# Desplegar (confirmar con "y" cuando pregunte por cambios de IAM)
npx cdk deploy
```

Al terminar, la consola muestra algo como:

```text
Outputs:
HelloCdkStack.myFunctionUrlOutput = https://<id>.lambda-url.us-east-1.on.aws/
HelloCdkStack.BucketNameOutput = hellocdkstack-santiagojaimes-semillerobucket...
HelloCdkStack.HolaMundoS3UriOutput = s3://hellocdkstack-santiagojaimes-semillerobucket.../hola.txt
```

### E. Verificación de los recursos

```bash
# Invocar la Lambda (reemplazar por la URL de la salida)
curl https://<id>.lambda-url.us-east-1.on.aws/
# Respuesta esperada: "Hello CDK!"

# Ver el contenido del bucket y leer el archivo (reemplazar el nombre del bucket)

# Ver el contenido del bucket
aws s3 ls s3://<nombre-del-bucket>/

aws s3 ls s3://hellocdkstack-santiagojaim-semillerobucket345ae6a1-pjiwrg8f1skg/

# Leer el archivo
aws s3 cp s3://<nombre-del-bucket>/hola.txt -

aws s3 cp s3://hellocdkstack-santiagojaim-semillerobucket345ae6a1-pjiwrg8f1skg/hola.txt -

# Respuesta esperada: hola mundo
```

Para no copiar el nombre del bucket a mano:

```bash
BUCKET=$(aws cloudformation describe-stacks --stack-name HelloCdkStack-santiagojaimes \
  --query "Stacks[0].Outputs[?OutputKey=='BucketNameOutput'].OutputValue" --output text)
aws s3 cp s3://$BUCKET/hola.txt -
```

### F. Destrucción de la infraestructura

```bash
# Eliminar todos los recursos para evitar costos y cerrar la URL pública
npx cdk destroy
```

---

## 5. Solución de problemas

| Síntoma | Causa probable y solución |
|---|---|
| `Unable to resolve AWS account to use` / `ExpiredToken` | La sesión SSO expiró: `aws sso login --profile semillero` |
| `SSM parameter /cdk-bootstrap/hnb659fds/version not found` | La cuenta o la región no tiene bootstrap: `npx cdk bootstrap` |
| `AccessDenied` en el bootstrap | El rol no tiene permisos para crear el stack `CDKToolkit`. Pedirle al líder del semillero que confirme si la cuenta ya está preparada |
| El `curl` responde `Forbidden` | La URL tarda unos segundos en quedar activa después del despliegue; reintentar |
