# Explicación: cómo funciona el proyecto

Este documento explica los conceptos de AWS CDK que aparecen en el ejercicio y
qué pasa por dentro cuando se ejecuta cada comando.

## 1. ¿Qué es AWS CDK?

AWS CDK (Cloud Development Kit) permite definir infraestructura de AWS con un
lenguaje de programación (aquí TypeScript) en lugar de escribir plantillas de
CloudFormation a mano. El código de CDK no crea recursos directamente: genera
una plantilla de CloudFormation y es CloudFormation quien crea, actualiza y
borra los recursos.

```mermaid
flowchart LR
    TS[Código TypeScript<br/>bin/ + lib/] -- cdk synth --> CF[Plantilla CloudFormation<br/>cdk.out/]
    CF -- cdk deploy --> STACK[Stack en CloudFormation]
    STACK --> L[Lambda + Function URL]
    STACK --> B[Bucket S3]
    STACK --> H[hola.txt]
```

## 2. Conceptos básicos

| Concepto | En este proyecto | Qué es |
|---|---|---|
| **App** | `bin/hello-cdk.ts` | La raíz de todo. Contiene uno o más stacks. |
| **Stack** | `HelloCdkStack` en `lib/hello-cdk-stack.ts` | Unidad de despliegue. Cada stack se convierte en un stack de CloudFormation. |
| **Construct** | `lambda.Function`, `s3.Bucket`, `s3deploy.BucketDeployment` | Bloques que representan uno o varios recursos de AWS. |
| **Environment** | `env: { account, region }` | Cuenta y región donde se despliega el stack. |
| **Output** | `CfnOutput` | Valores que se imprimen al desplegar (URL, nombre del bucket). |

Los constructs tienen tres niveles:

- **L1** (`CfnBucket`, `CfnFunction`): equivalen uno a uno a un recurso de CloudFormation.
- **L2** (`s3.Bucket`, `lambda.Function`): agregan valores por defecto seguros y métodos útiles, como `addFunctionUrl()`. Son los que se usan aquí.
- **L3** o patrones (`BucketDeployment`): combinan varios recursos para resolver una tarea completa.

## 3. Parte 1: la Lambda del tutorial

```typescript
const myFunction = new lambda.Function(this, 'HelloWorldFunction', {
  runtime: lambda.Runtime.NODEJS_24_X,
  handler: 'index.handler',
  code: lambda.Code.fromInline(`...`),
});

const myFunctionUrl = myFunction.addFunctionUrl({
  authType: lambda.FunctionUrlAuthType.NONE,
});
```

- `Code.fromInline` mete el código JavaScript directamente en la plantilla (propiedad `ZipFile`), sin necesidad de un archivo aparte.
- `handler: 'index.handler'` le indica a Lambda que ejecute la función `handler` del archivo `index.js`, que es el nombre que Lambda le da al código en línea.
- CDK crea solo el rol de IAM que necesita la función para escribir logs en CloudWatch.
- `addFunctionUrl` crea un endpoint HTTPS para la función. Con `authType: NONE` cualquiera puede invocarla, por eso hay que ejecutar `cdk destroy` al terminar.

**Runtime:** el tutorial usa `NODEJS_20_X`, pero Lambda marcó Node.js 20 como
obsoleto el 30 de abril de 2026. La propia validación de CDK lo advierte al
sintetizar, así que se usa `NODEJS_24_X`. El código de la función no cambia.

## 4. Parte 2: bucket S3 con `hola.txt`

```typescript
const bucket = new s3.Bucket(this, 'SemilleroBucket', {
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  encryption: s3.BucketEncryption.S3_MANAGED,
  enforceSSL: true,
  removalPolicy: cdk.RemovalPolicy.DESTROY,
  autoDeleteObjects: true,
});

new s3deploy.BucketDeployment(this, 'DeployHolaMundo', {
  sources: [s3deploy.Source.data('hola.txt', 'hola mundo')],
  destinationBucket: bucket,
  contentType: 'text/plain; charset=utf-8',
});
```

### El bucket

| Propiedad | Efecto |
|---|---|
| `blockPublicAccess: BLOCK_ALL` | Nadie puede hacer público el bucket ni sus archivos. |
| `encryption: S3_MANAGED` | Los archivos se guardan cifrados (SSE-S3). |
| `enforceSSL: true` | Una política del bucket rechaza las peticiones que no usan HTTPS. |
| `removalPolicy: DESTROY` | Al borrar el stack también se borra el bucket. Por defecto CDK lo conserva. |
| `autoDeleteObjects: true` | Vacía el bucket antes de borrarlo. S3 no permite borrar un bucket que tiene archivos. |

No se le dio un nombre fijo al bucket: CDK genera uno único (los nombres de
bucket son globales en todo AWS) y lo publica en la salida `BucketNameOutput`.

### Cómo se sube el archivo de forma automática

`Source.data('hola.txt', 'hola mundo')` crea el archivo a partir de un texto,
sin necesidad de tenerlo en el disco. El proceso es el siguiente:

```mermaid
sequenceDiagram
    participant CLI as cdk deploy
    participant Assets as Bucket de assets (bootstrap)
    participant CFN as CloudFormation
    participant CR as Lambda del BucketDeployment
    participant S3 as SemilleroBucket

    CLI->>CLI: cdk synth empaqueta hola.txt en un .zip (asset)
    CLI->>Assets: sube el .zip
    CLI->>CFN: despliega la plantilla
    CFN->>S3: crea el bucket
    CFN->>CR: invoca el custom resource Custom::CDKBucketDeployment
    CR->>Assets: descarga el .zip
    CR->>S3: copia hola.txt al bucket
    CR-->>CFN: listo
```

Por eso, al sintetizar, aparecen más recursos de los que se escribieron:

| Recurso extra | Para qué |
|---|---|
| Lambda en Python con una capa (`LayerVersion`) de AWS CLI | Ejecuta la copia del archivo al bucket (`BucketDeployment`). |
| Lambda en Node.js (`Custom::S3AutoDeleteObjects`) | Vacía el bucket cuando se destruye el stack (`autoDeleteObjects`). |
| Roles y políticas de IAM | Dan a esas Lambdas permiso solo sobre los buckets que necesitan. |

Si se cambia el texto en el código y se vuelve a desplegar, CDK detecta que
cambió el asset y actualiza el archivo en el bucket.

## 5. Qué hace cada comando

| Comando | Qué hace | ¿Necesita AWS? |
|---|---|---|
| `npm run build` | Revisa los tipos de TypeScript | No |
| `npm test` | Sintetiza el stack en memoria y verifica la plantilla con Jest | No |
| `npx cdk list` | Lista los stacks de la app | No |
| `npx cdk synth` | Genera la plantilla de CloudFormation y los assets en `cdk.out/` | No |
| `npx cdk bootstrap` | Crea el stack `CDKToolkit` (bucket de assets, roles de despliegue). Una vez por cuenta y región | Sí |
| `npx cdk diff` | Compara el código con lo que está desplegado | Sí |
| `npx cdk deploy` | Sube los assets y crea o actualiza el stack | Sí |
| `npx cdk destroy` | Borra el stack y todos sus recursos | Sí |

### Por qué se necesita el bootstrap

`cdk deploy` tiene que subir archivos (como el `.zip` con `hola.txt`) a algún
lugar antes de que CloudFormation los use. El bootstrap crea ese lugar: un
bucket de assets y los roles de IAM que usa la CLI para desplegar. Sin él,
`cdk deploy` falla. En una cuenta compartida normalmente ya está hecho.

## 6. Pruebas

`test/hello-cdk.test.ts` usa `aws-cdk-lib/assertions` para sintetizar el stack
y revisar la plantilla sin desplegar nada:

| Prueba | Qué valida |
|---|---|
| Lambda | Runtime `nodejs24.x`, handler `index.handler` y que el código responde `Hello CDK!` |
| Function URL | Existe con `AuthType: NONE` |
| Bucket privado | Bloqueo de acceso público completo y cifrado |
| Destrucción | `DeletionPolicy: Delete` y el custom resource que vacía el bucket |
| Carga del archivo | Existe un `Custom::CDKBucketDeployment` con `content-type: text/plain` |
| Salidas | Están las tres salidas del stack |

Además, se comprobó que en el asset generado en `cdk.out/` el archivo
`hola.txt` contiene exactamente `hola mundo`.

## 7. Buenas prácticas aplicadas

- **Nada en la consola web:** todo se crea, cambia y borra desde el código.
- **Sin secretos en el repositorio:** la cuenta y la región salen del perfil de AWS CLI.
- **Nombre de stack único por persona**, para no pisar el despliegue de otro integrante en la misma cuenta.
- **Etiquetas** `proyecto` y `autor` en todos los recursos, para identificarlos en la cuenta.
- **Limpieza completa** con `cdk destroy`, incluido el bucket con su contenido.
