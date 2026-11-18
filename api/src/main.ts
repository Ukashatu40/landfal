import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  setupApp(app);

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Landfall API')
      .setDescription(
        'REST API for the Landfall study-abroad platform: authentication, schools, programs, ' +
          'scholarships, applications, documents, payments, recommendations, notifications and the blog.',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addTag(
        'Authentication',
        'Sign-up, login, token refresh and password reset',
      )
      .addTag(
        'Schools',
        'School management operations (CRUD, logo upload, status toggle)',
      )
      .addTag(
        'Programs',
        'Degree program management (CRUD, filtering, status toggle)',
      )
      .addTag('Users', 'User management operations')
      .addTag('Applications', 'Student application lifecycle management')
      .addTag('Documents', 'Document upload and verification')
      .addTag('Payments', 'Payment processing and tracking')
      .addTag('Recommendations', 'Admin recommendation system')
      .addTag('Notifications', 'User notification management')
      .addTag('Dashboard', 'Student dashboard data')
      .addTag('Scholarships', 'Scholarship listing, filtering and management')
      .addTag(
        'Lookups',
        'Dropdown data for countries, degree types and fields of study',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    document.security = [{ 'JWT-auth': [] }];
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.PORT || 8002;
  await app.listen(port);

  console.log(`                                                    
 Landfall API                                                                    
    Server Status:  Running                                   
    Environment: ${process.env.NODE_ENV || 'development'}                                                                                                     
    Application URL: http://localhost:${port}                   
    API Documentation: http://localhost:${port}/api/docs                                                                                   
  `);
}

void bootstrap();
