FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /workspace

RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/*

COPY backend/.mvn/ .mvn/
COPY backend/mvnw backend/pom.xml ./
COPY backend/src/main/ src/main/
RUN --mount=type=cache,target=/root/.m2 \
    sh ./mvnw --batch-mode --no-transfer-progress -Dmaven.test.skip=true package

COPY infra/e2e/fixtures/ fixtures/
RUN mkdir -p /e2e/app /e2e/provider \
    && cd /e2e/app \
    && jar -xf /workspace/target/backend-0.1.0-SNAPSHOT.jar \
    && javac -cp 'BOOT-INF/classes:BOOT-INF/lib/*' -d /e2e/provider \
        /workspace/fixtures/E2eTutorConfiguration.java

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN groupadd --system codelearn && useradd --system --gid codelearn codelearn
COPY --from=build --chown=codelearn:codelearn /e2e/app/BOOT-INF/classes/ classes/
COPY --from=build --chown=codelearn:codelearn /e2e/app/BOOT-INF/lib/ lib/
COPY --from=build --chown=codelearn:codelearn /e2e/provider/ provider/
RUN install -d -m 0700 -o codelearn -g codelearn /var/lib/edusky/tutor
USER codelearn
EXPOSE 8080
ENTRYPOINT ["java", "-cp", "/app/provider:/app/classes:/app/lib/*", "vn.edu.codelearn.platform.CodeLearnApplication"]
