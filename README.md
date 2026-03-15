# Redis-Auth-Server API

## Description
This project delivers a robust and high-performance authentication and authorization API built with Node.js and Express. It leverages the power of Redis for efficient session management, token blacklisting, and brute-force protection, ensuring a secure and responsive user experience. Database interactions are handled seamlessly with Prisma ORM and MySQL, providing a scalable and reliable foundation for user data.

## Overview
The Redis-Auth-Server API is a backend service designed for secure user authentication. It is developed using Node.js and the Express.js framework for routing. User data is persisted in a MySQL database, managed through Prisma ORM, which provides an elegant and type-safe way to interact with the database. For enhanced security and performance, Redis is integrated to manage user session status, blacklist invalid JSON Web Tokens (JWTs), and implement rate-limiting strategies for login attempts. Authentication is handled via JWTs, with `bcrypt` used for secure password hashing.

## Features
-   **Secure User Authentication**: Provides robust endpoints for user registration and login.
-   **JWT-based Authorization**: Implements stateless, token-based authentication for securing API routes.
-   **Redis for Session Management**: Tracks user online/offline status in real-time.
-   **Token Blacklisting**: Utilizes Redis to immediately invalidate JWTs upon logout or compromise.
-   **Brute-Force Protection**: Implements Redis-backed rate limiting on login attempts to prevent dictionary attacks.
-   **Password Hashing**: Securely stores user passwords using `bcrypt` for one-way encryption.
-   **Password Reset Flow**: Features a secure, time-limited password reset mechanism.
-   **Database ORM**: Leverages Prisma ORM for efficient and scalable database interactions with MySQL.
-   **Middleware-Driven Security**: Centralized session validation middleware for protected routes.

## Getting Started
To get this project up and running locally, follow these steps.

### Installation
1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/aoheich/redis_auth_server.git
    cd redis_auth_server
    ```
2.  **Install Dependencies**:
    ```bash
    npm install
    ```
3.  **Generate Prisma Client**:
    ```bash
    npx prisma generate
    ```
    This command generates the Prisma client based on your `schema.prisma` file, specifically into the `generated/prisma` directory as configured.
4.  **Set Up Your Database**:
    Ensure you have a MySQL server running and accessible. Then, apply the Prisma schema to your database. If this is your first time setting up the database, you can run:
    ```bash
    npx prisma migrate dev --name init
    ```
    This will create the necessary `User` table in your database.

### Environment Variables
Create a `.env` file in the root directory of the project and populate it with the following required variables:

```ini
PORT=8080
DATABASE_URL="mysql://user:password@localhost:3306/database_name?schema=public"
JWTSECRET="your_strong_secret_key_for_jwt_signing"
```

*   `PORT`: The port on which the Express server will listen.
*   `DATABASE_URL`: Your MySQL connection string. Ensure the `user`, `password`, `localhost:3306`, and `database_name` are correctly configured for your environment.
*   `JWTSECRET`: A long, random, and strong secret key used for signing and verifying JSON Web Tokens.

## Usage
Once the server is running, you can interact with the API using a tool like Postman, Insomnia, or `curl`.

1.  **Start the Server**:
    ```bash
    npm start
    ```
    The server will start and listen on the port specified in your `.env` file (e.g., `http://localhost:8080`).

2.  **Interact with API Endpoints**:
    Use the API Documentation section below to understand the available endpoints. For authenticated routes, you will first need to `POST /api/login` to obtain an `access_token`. This token must then be included in the `Authorization` header of subsequent requests in the format `Authorization: Bearer <your_access_token>`.

    **Example `curl` for Login**:
    ```bash
    curl -X POST http://localhost:8080/api/login \
    -H "Content-Type: application/json" \
    -d '{"email": "test@example.com", "password": "securepassword"}'
    ```

## API Documentation

### Base URL
`http://localhost:PORT/api` (replace `PORT` with your configured port)

### Endpoints

#### POST /api/register
Registers a new user with an email and password.

**Request**:
```json
{
  "email": "string",
  "password": "string"
}
```
*   `email`: User's unique email address (required).
*   `password`: User's password (required).

**Response**:
```json
{
  "msg": "User Registered Successfully"
}
```

**Errors**:
-   `400 Bad Request`: `{"msg": "Invalid Credentials"}` - If email or password is empty, or if the email already exists.

#### POST /api/login
Authenticates a user and issues a JWT access token.

**Request**:
```json
{
  "email": "string",
  "password": "string"
}
```
*   `email`: User's registered email address (required).
*   `password`: User's password (required).

**Response**:
```json
{
  "msg": "Login Successfull",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Errors**:
-   `400 Bad Request`: `{"msg": "Invalid Credentials"}` - If email or password is empty, user not found, or incorrect password.
-   `429 Too Many Requests`: `{"msg": "Too many failed login attempts try again later"}` - If multiple failed login attempts from the same IP occur within a short period.

#### POST /api/logout
Invalidates the current session's JWT by blacklisting it in Redis and sets the user's status to offline.

**Request**:
**Headers**:
```
Authorization: Bearer <your_access_token>
```

**Response**:
```json
{
  "msg": "Logout Successfull"
}
```

**Errors**:
-   `401 Unauthorized`: `{"msg": "Authorization Required"}` - If the `Authorization` header is missing.
-   `401 Unauthorized`: `{"msg": "Invalid Authorization Format"}` - If the `Authorization` header is malformed.
-   `401 Unauthorized`: `{"msg": "Invalid or Expired Token"}` - If the provided JWT is invalid or expired.

#### POST /api/reset_request
Generates a unique password reset code for the authenticated user. This code is stored in Redis for a limited time.

**Request**:
**Headers**:
```
Authorization: Bearer <your_access_token>
```

**Response**:
```json
{
  "code": "e0b1c2d3-e4f5-6789-abcd-ef0123456789"
}
```

**Errors**:
-   `401 Unauthorized`: `{"msg": "Authorization Required"}` - If `Authorization` header is missing.
-   `401 Unauthorized`: `{"msg": "Invalid Authorization Format"}` - If `Authorization` header is malformed.
-   `401 Unauthorized`: `{"msg": "Authorization Required"}` - If the token is blacklisted.
-   `401 Unauthorized`: `{"msg": "Invalid Credentials"}` - If the user associated with the token is not found.
-   `401 Unauthorized`: `{"msg": "Login Again"}` - If the user's status is 'offline' in Redis.
-   `401 Unauthorized`: `{"msg": "Invalid or Expired Token"}` - If the provided JWT is invalid or expired.

#### POST /api/password_reset
Resets the authenticated user's password using a valid reset code.

**Request**:
**Headers**:
```
Authorization: Bearer <your_access_token>
```
**Body**:
```json
{
  "code": "string",
  "new_password": "string"
}
```
*   `code`: The password reset code received from `/api/reset_request` (required).
*   `new_password`: The new password for the user (required).

**Response**:
```json
{
  "msg": "Password Changed Successfully"
}
```

**Errors**:
-   `400 Bad Request`: `{"msg": "Invalid Credentials"}` - If `code` or `new_password` is empty, or if the code does not match the authenticated user.
-   `400 Bad Request`: `{"msg": "Invalid Code"}` - If the provided `code` is not found or has expired in Redis.
-   (Also includes all `401 Unauthorized` errors from `validate_session` middleware, as listed for `/api/reset_request`.)

#### GET /api/stats
Retrieves basic statistics, including the total number of registered users and information about the requesting user.

**Request**:
**Headers**:
```
Authorization: Bearer <your_access_token>
```

**Response**:
```json
{
  "requester_id": "e0b1c2d3-e4f5-6789-abcd-ef0123456789",
  "requester_email": "test@example.com",
  "data": 5
}
```

**Errors**:
-   (Includes all `401 Unauthorized` errors from `validate_session` middleware, as listed for `/api/reset_request`.)

## Technologies Used

| Technology         | Description                                                      | Version |
| :----------------- | :--------------------------------------------------------------- | :------ |
| **Node.js**        | JavaScript runtime environment                                   | 20.x    |
| **Express.js**     | Fast, unopinionated, minimalist web framework for Node.js        | 5.2.1   |
| **Prisma ORM**     | Next-generation ORM for Node.js and TypeScript                   | 6.19.2  |
| **Redis**          | In-memory data structure store, used for caching and messaging   | 5.11.0  |
| **MySQL**          | Open-source relational database management system                | -       |
| **bcrypt**         | Library for hashing passwords                                    | 6.0.0   |
| **jsonwebtoken**   | Implementation of JSON Web Tokens (JWT)                          | 9.0.3   |
| **nodemon**        | Tool that helps develop Node.js based applications by automatically restarting the node application when file changes in the directory are detected | 3.1.14  |

## Contributing
We welcome contributions to the Redis-Auth-Server API! To contribute, please follow these guidelines:

*   🌿 **Fork the Repository**: Start by forking the project to your GitHub account.
*   🌳 **Create a New Branch**: Make a new branch for your feature or bug fix. Use descriptive names like `feature/add-user-profile` or `bugfix/fix-login-error`.
*   🚀 **Implement Your Changes**: Write clean, maintainable code that adheres to the project's style.
*   🧪 **Write Tests**: Ensure your changes are well-tested to prevent regressions.
*   📝 **Update Documentation**: If your changes impact functionality, update the README or relevant documentation.
*   ⬆️ **Commit Your Changes**: Use clear and concise commit messages.
*   📥 **Submit a Pull Request**: Open a pull request against the `main` branch of this repository. Provide a detailed description of your changes.

## License
This project is licensed under the ISC License.

## Author Info
**[Your Name Here]**
*   **LinkedIn**: [https://www.linkedin.com/in/yourusername/](https://www.linkedin.com/in/yourusername/)
*   **X (Twitter)**: [https://twitter.com/yourusername](https://twitter.com/yourusername)

---

[![Node.js Version](https://img.shields.io/badge/Node.js-20.x-green)](https://nodejs.org/)
[![Express.js Version](https://img.shields.io/badge/Express.js-5.2.1-blue)](https://expressjs.com/)
[![Prisma ORM Version](https://img.shields.io/badge/Prisma-6.19.2-darkblue)](https://www.prisma.io/)
[![Redis Version](https://img.shields.io/badge/Redis-5.11.0-red)](https://redis.io/)
[![JWT Version](https://img.shields.io/badge/JSON%20Web%20Token-9.0.3-lightgrey)](https://jwt.io/)
[![bcrypt Version](https://img.shields.io/badge/bcrypt-6.0.0-orange)](https://www.npmjs.com/package/bcrypt)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/aoheich/redis_auth_server/actions)

[![Readme was generated by Dokugen](https://img.shields.io/badge/Readme%20was%20generated%20by-Dokugen-brightgreen)](https://www.npmjs.com/package/dokugen)