#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { HelloCdkStack } from '../lib/hello-cdk-stack';

const app = new cdk.App();

new HelloCdkStack(app, 'HelloCdkStack', {
  // Nombre real del stack en CloudFormation. Lleva el nombre del autor para
  // no chocar con los stacks de otros integrantes del semillero que
  // despliegan el mismo tutorial en la misma cuenta.
  stackName: 'HelloCdkStack-santiagojaimes',
  // El tutorial escribe la cuenta y la región a mano. Aquí se toman del
  // perfil de AWS CLI con el que se ejecuta cdk (por ejemplo
  // --profile semillero), así no queda el ID de la cuenta en el repositorio.
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: 'Assignment CDK semillero: Lambda del tutorial + bucket S3 con hola.txt',
});

// Etiquetas comunes para identificar los recursos en la cuenta
cdk.Tags.of(app).add('proyecto', 'semillero-cdk');
cdk.Tags.of(app).add('autor', 'santiago-jaimes');
