# Site Material & Task Tracker

A simple web application designed to make it easier to manage construction sites, keep track of materials, and organize daily tasks.

The app allows users to manage multiple construction sites, monitor available stock, and keep an eye on ongoing work from one place.

### Technologies Used
- Node.js
- Express.js
- SQLite
- HTML
- CSS
- JavaScript

## Features

- **Site Management:** Add new construction sites and remove existing ones whenever needed.
- **Material Tracking:** Keep a record of materials available at each site, including newly received stock and materials used.
- **Low Stock Alerts:** Get a warning whenever the available quantity drops below the set minimum level.
- **Task Management:** Create and manage tasks for each site with priority levels, due dates, and status updates.
- **Task Status:** Update tasks as Pending, In Progress, or Done.
- **Data Validation:** Server-side validation helps prevent incorrect data from being saved.
- **Safe Rendering:** User-provided content is escaped before displaying it on the page.

## Getting Started

Follow these steps to run the project on your local machine.

**1. Install Node.js**

Make sure Node.js (version 18 or above) is installed on your system. You can get it from the official Node.js website.

**2. Install Dependencies**

Open the project folder in your terminal and run:

```bash
npm install
```

**3. Start the Application**

Once the dependencies are installed, start the server:

```bash
npm start
```

**4. Open in Browser**

Visit the following address to access the application:

```text
http://localhost:3000
```

The SQLite database (`site_tracker.db`) is generated automatically when the application starts. It also comes with some sample records to help you get started.

## Project Structure

Here's how the project files are organized:

```text
server.js
db.js
public/
  index.html
  style.css
  app.js
```

- **server.js:** Runs the Express server and handles API requests.
- **db.js:** Sets up the SQLite database, creates the required tables, and inserts sample data.
- **index.html:** Contains the main structure of the application.
- **style.css:** Handles the layout and overall appearance of the website.
- **app.js:** Manages frontend interactions, sends API requests, and updates the displayed data.

## Database Structure

The application uses SQLite with three main tables:

- **sites:** Stores information about construction sites.
- **materials:** Keeps track of materials associated with each site.
- **tasks:** Stores tasks assigned to individual sites.

Each site can have multiple materials and tasks.

Foreign keys are used to connect the tables. The `ON DELETE CASCADE` rule ensures that when a site is deleted, its associated materials and tasks are automatically removed as well.

## REST API Endpoints

The backend provides the following API routes:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/sites` | Fetch all sites along with task and stock information |
| POST | `/api/sites` | Create a new construction site |
| DELETE | `/api/sites/:id` | Remove a site |
| GET / POST | `/api/sites/:id/materials` | View or add materials to a site |
| PATCH | `/api/materials/:id/adjust` | Update material stock quantities |
| DELETE | `/api/materials/:id` | Remove a material |
| GET / POST | `/api/sites/:id/tasks` | View or create site tasks |
| PATCH | `/api/tasks/:id` | Update a task's status |
| DELETE | `/api/tasks/:id` | Delete a task |

## Future Improvements

There are several ways this project can be improved in the future:

- **User Authentication:** Add a login and registration system using JWT and bcrypt for secure password handling.
- **MySQL Integration:** Move from SQLite to MySQL for a more scalable database setup.
- **CSV Export:** Allow users to download material records in CSV format.
- **Progress Charts:** Add visual charts to show task completion and overall site progress.
- **Online Deployment:** Deploy the application using Render or Railway so it can be accessed online.

These improvements can make the application more useful and closer to a real-world construction site management system.